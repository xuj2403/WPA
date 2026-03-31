// case2-webGPU game icl.js 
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

  createPipeline() {
          // 显式定义绑定组布局（核心优化）
          const cameraBindGroupLayout = this.device.createBindGroupLayout({
            entries: [{
              binding: 0,
              visibility: GPUShaderStage.VERTEX,
              buffer: { type: "uniform" }
            }]
          });
      
          const modelBindGroupLayout = this.device.createBindGroupLayout({
            entries: [
              {
                binding: 0,
                visibility: GPUShaderStage.VERTEX,
                buffer: { type: "uniform" }
              },
              {
                binding: 1,
                visibility: GPUShaderStage.FRAGMENT,
                texture: { sampleType: "float", viewDimension: "2d" }
              },
              {
                binding: 2,
                visibility: GPUShaderStage.FRAGMENT,
                sampler: { type: "filtering" }
              }
            ]
          });
      
          // 管线布局
          const pipelineLayout = this.device.createPipelineLayout({
            bindGroupLayouts: [cameraBindGroupLayout, modelBindGroupLayout]
          });
    return this.device.createRenderPipeline({
      layout: pipelineLayout, // 显式布局替代auto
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

            struct VSOut {
              @builtin(position) position : vec4<f32>,
              @location(0) uv : vec2<f32>,
            };

            @vertex
            fn main(input : VSIn) -> VSOut {
              // var out : VSOut;
              // out.position = camera.vp * modelData.model * vec4<f32>(input.position, 1.0);
              // out.uv = input.uv;
              // return out;
              // 修改： 提前计算矩阵乘积，减少GPU指令数
              let mvp = camera.vp * modelData.model;
              return mvp * vec4<f32>(input.position, 1.0);
            }
          `
        }),
        entryPoint: "main",
        buffers: [
          {
            arrayStride: 20,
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
              return textureSample(tex, smp, uv);
            }
          `
        }),
        entryPoint: "main",
        targets: [{ format: this.format }]
      },
      primitive: { topology: "triangle-list", cullMode: "back" },
      depthStencil: {
        depthWriteEnabled: true,
        depthCompare: "less",
        format: "depth24plus"
      }
    });
  }

  render(cameraVP) {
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
//慢速原因，写1000次数据，建 1000 次 bindGroup，画1000次 draw call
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