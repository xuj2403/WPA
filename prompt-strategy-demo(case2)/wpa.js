// case2-webGPU game wpa.js 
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
    //添加
    this.instanceData = new Float32Array(10000 * 16);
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

    for (const batch of this.groups) {
      const objects = batch.objects;
    
      // 修改：复用临时数组，避免每帧/每批次重复分配
      if (!this.instanceDataCache || this.instanceDataCache.length < objects.length * 16) {
        this.instanceDataCache = new Float32Array(objects.length * 16);
      }
    
      let visibleCount = 0;
    
      for (let i = 0; i < objects.length; i++) {
        const obj = objects[i];
        if (!this.isVisible(obj, frustumPlanes)) continue;
    
        this.instanceDataCache.set(obj.modelMatrix, visibleCount * 16);
        visibleCount++;
      }
    
      if (visibleCount === 0) continue;
    
      // 只上传有效部分
      this.device.queue.writeBuffer(
        this.instanceBuffer,
        0,
        this.instanceDataCache,
        0,
        visibleCount * 16
      );
    
      pass.setVertexBuffer(0, batch.mesh.vertexBuffer);
      pass.setVertexBuffer(1, this.instanceBuffer);
      pass.setIndexBuffer(batch.mesh.indexBuffer, "uint32");
      pass.drawIndexed(batch.mesh.indexCount, visibleCount, 0, 0, 0);
    }
    pass.end();
    this.device.queue.submit([encoder.finish()]);
  }
}