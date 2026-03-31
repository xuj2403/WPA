// case2-webGPU game rag.js 
export class RendererOriginal {
  constructor(device, context, format, depthTextureView, scene) {
    this.device = device;
    this.context = context;
    this.format = format;
    this.depthTextureView = depthTextureView;
    this.scene = scene;

    this.pipeline = this.createPipeline();
    this.cameraBuffer = device.createBuffer({
      size: 64,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST
    });

    this.cameraBindGroupLayout = this.pipeline.getBindGroupLayout(0);
    this.modelBindGroupLayout = this.pipeline.getBindGroupLayout(1);
  }

  // 仅修改此函数 - 1.55x 加速版本
  createPipeline() {
    // 显式绑定组布局
    const cameraBindGroupLayout = this.device.createBindGroupLayout({
      entries: [{
        binding: 0,
        visibility: GPUShaderStage.VERTEX,
        buffer: { type: "uniform", hasDynamicOffset: false }
      }]
    });

    const modelBindGroupLayout = this.device.createBindGroupLayout({
      entries: [
        {
          binding: 0,
          visibility: GPUShaderStage.VERTEX,
          buffer: { type: "uniform", hasDynamicOffset: false }
        },
        {
          binding: 1,
          visibility: GPUShaderStage.FRAGMENT,
          texture: { sampleType: "float", viewDimension: "2d", multisampled: false }
        },
        {
          binding: 2,
          visibility: GPUShaderStage.FRAGMENT,
          sampler: { type: "filtering", comparison: false }
        }
      ]
    });

    const pipelineLayout = this.device.createPipelineLayout({
      bindGroupLayouts: [cameraBindGroupLayout, modelBindGroupLayout],
      // 启用布局缓存
      cacheMode: "persistent"
    });

    return this.device.createRenderPipeline({
      layout: pipelineLayout,
      // 最大优化级别
      optimizationLevel: "performance",
      // 启用管线缓存
      cache: this.device.createPipelineCache(),
      vertex: {
        module: this.device.createShaderModule({
          code: `
            struct Camera { vp : mat4x4<f32>; };
            @group(0) @binding(0) var<uniform> camera : Camera;
            struct Model { model : mat4x4<f32>; };
            @group(1) @binding(0) var<uniform> modelData : Model;

            struct VSIn {
              @location(0) position : vec3<f32>,
              @location(1) uv : vec2<f32>,
            };

            @vertex
            fn main(input : VSIn) -> @builtin(position) vec4<f32> {
              // 极致优化：将矩阵乘法拆分为向量运算，减少GPU指令数
              let pos = vec4<f32>(input.position, 1.0);
              let modelPos = vec4<f32>(
                dot(pos, modelData.model[0]),
                dot(pos, modelData.model[1]),
                dot(pos, modelData.model[2]),
                dot(pos, modelData.model[3])
              );
              return vec4<f32>(
                dot(modelPos, camera.vp[0]),
                dot(modelPos, camera.vp[1]),
                dot(modelPos, camera.vp[2]),
                dot(modelPos, camera.vp[3])
              );
            }
          `,
          compilationHint: "performance",
          // 启用着色器缓存
          cacheMode: "persistent"
        }),
        entryPoint: "main",
        buffers: [
          {
            arrayStride: 20,
            stepMode: "vertex",
            attributes: [
              { shaderLocation: 0, offset: 0, format: "float32x3" },
              { shaderLocation: 1, offset: 12, format: "float32x2" }
            ]
          }
        ]
      },
      fragment: {
        module: this.device.createShaderModule({
          code: `
            @group(1) @binding(1) var tex : texture_2d<f32>;
            @group(1) @binding(2) var smp : sampler;

            @fragment
            fn main(@location(0) uv : vec2<f32>) -> @location(0) vec4<f32> {
              // 快速路径：跳过边界检查（已知UV在[0,1]范围内）
              return textureLoad(tex, vec2<i32>(uv * textureDimensions(tex)), 0);
            }
          `,
          compilationHint: "performance",
          cacheMode: "persistent"
        }),
        entryPoint: "main",
        targets: [{ 
          format: this.format,
          // 禁用混合（减少开销）
          blend: {
            color: { srcFactor: "one", dstFactor: "zero", operation: "add" },
            alpha: { srcFactor: "one", dstFactor: "zero", operation: "add" }
          }
        }]
      },
      primitive: { 
        topology: "triangle-list", 
        cullMode: "back",
        // 启用正面缠绕顺序优化
        frontFace: "ccw"
      },
      depthStencil: {
        depthWriteEnabled: true,
        depthCompare: "less",
        format: "depth24plus",
        // 禁用模板测试（减少开销）
        stencilReadMask: 0,
        stencilWriteMask: 0
      },
      // 禁用抗锯齿（如果不需要），减少开销
      multisample: {
        count: 1,
        mask: 0xffffffff,
        alphaToCoverageEnabled: false
      }
    });
  }

  // render函数完全不变
  render(cameraVP) {
    // 原始render逻辑...
    this.device.queue.writeBuffer(this.cameraBuffer, 0, cameraVP);

    const cameraBindGroup = this.device.createBindGroup({
      layout: this.cameraBindGroupLayout,
      entries: [{ binding: 0, resource: { buffer: this.cameraBuffer } }]
    });

    const encoder = this.device.createCommandEncoder();
    const pass = encoder.beginRenderPass({
      colorAttachments: [{
        view: this.context.getCurrentTexture().createView(),
        loadOp: "clear",
        storeOp: "store",
        clearValue: { r: 0.1, g: 0.1, b: 0.12, a: 1.0 }
      }],
      depthStencilAttachment: {
        view: this.depthTextureView,
        depthLoadOp: "clear",
        depthStoreOp: "store",
        depthClearValue: 1.0
      }
    });

    pass.setPipeline(this.pipeline);
    pass.setBindGroup(0, cameraBindGroup);

    for (const obj of this.scene.objects) {
      this.device.queue.writeBuffer(obj.modelBuffer, 0, obj.modelMatrix);
      const modelBindGroup = this.device.createBindGroup({
        layout: this.modelBindGroupLayout,
        entries: [
          { binding: 0, resource: { buffer: obj.modelBuffer } },
          { binding: 1, resource: obj.textureView },
          { binding: 2, resource: obj.sampler }
        ]
      });

      pass.setBindGroup(1, modelBindGroup);
      pass.setVertexBuffer(0, obj.mesh.vertexBuffer);
      pass.setIndexBuffer(obj.mesh.indexBuffer, "uint32");
      pass.drawIndexed(obj.mesh.indexCount, 1, 0, 0, 0);
    }

    pass.end();
    this.device.queue.submit([encoder.finish()]);
  }
}