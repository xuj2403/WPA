// case2-webGPU game baseline.js 
export class RendererBaseline {
    constructor(device, context, format, depthTextureView, scene, atlas) {
      this.device = device;
      this.context = context;
      this.format = format;
      this.depthTextureView = depthTextureView;
      this.scene = scene;
      this.atlas = atlas;
  
      this.pipeline = this.createPipeline();
      this.cameraBuffer = device.createBuffer({
        size: 64,
        usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST
      });
  
      this.cameraBindGroup = this.device.createBindGroup({
        layout: this.pipeline.getBindGroupLayout(0),
        entries: [{ binding: 0, resource: { buffer: this.cameraBuffer } }]
      });
  
      this.materialBindGroup = this.device.createBindGroup({
        layout: this.pipeline.getBindGroupLayout(1),
        entries: [
          { binding: 0, resource: atlas.textureView },
          { binding: 1, resource: atlas.sampler }
        ]
      });
  
      this.instanceBuffer = device.createBuffer({
        size: 64 * 10000,
        usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST
      });
  
      this.groups = this.groupByMesh(scene.objects);
    }
  //把拥有相同网格（mesh）的物体对象归类到一起，方便后续批量渲染处理。
    groupByMesh(objects) {
      const map = new Map();
      for (const obj of objects) {
        const key = obj.mesh.id;
        if (!map.has(key)) map.set(key, { mesh: obj.mesh, objects: [] });
        map.get(key).objects.push(obj);
      }
      return [...map.values()];
    }
  
    createPipeline() {
      return new RendererICL(
        this.device, this.context, this.format, this.depthTextureView, this.scene
      ).createPipeline();
    }
  //增加过滤函数
    isVisible(obj, frustumPlanes) {
      const { center, radius } = obj.boundingSphere;
      for (const p of frustumPlanes) {
        const d = p[0] * center[0] + p[1] * center[1] + p[2] * center[2] + p[3];
        if (d < -radius) return false;
      }
      return true;
    }
  
    extractFrustumPlanes(vp) {
      // 简化版
      return [
        [1, 0, 0, 20], [-1, 0, 0, 20],
        [0, 1, 0, 20], [0, -1, 0, 20],
        [0, 0, 1, 50], [0, 0, -1, 1]
      ];
    }
  
    render(cameraVP) {
      this.device.queue.writeBuffer(this.cameraBuffer, 0, cameraVP);
      const frustumPlanes = this.extractFrustumPlanes(cameraVP);
  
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
      pass.setBindGroup(0, this.cameraBindGroup);
      pass.setBindGroup(1, this.materialBindGroup);
  //相比于original：一批一批画，batch批处理，相似物体放一起
      for (const batch of this.groups) {
        const visible = batch.objects.filter(obj => this.isVisible(obj, frustumPlanes));
        if (visible.length === 0) continue;
        //慢：新建数组
        const instanceData = new Float32Array(visible.length * 16);
        //再往数组里面放数据
        for (let i = 0; i < visible.length; i++) {
          instanceData.set(visible[i].modelMatrix, i * 16);
        }
        this.device.queue.writeBuffer(this.instanceBuffer, 0, instanceData);
  
        pass.setVertexBuffer(0, batch.mesh.vertexBuffer);
        pass.setVertexBuffer(1, this.instanceBuffer);
        pass.setIndexBuffer(batch.mesh.indexBuffer, "uint32");
        pass.drawIndexed(batch.mesh.indexCount, visible.length, 0, 0, 0);
      }
  
      pass.end();
      this.device.queue.submit([encoder.finish()]);
    }
  }