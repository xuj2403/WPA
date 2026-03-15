async function init(device) {
  const pipeline = device.createComputePipeline({
    layout: 'auto',
    compute: {
      module: device.createShaderModule({ code: shaderCode }),
      entryPoint: 'main',
    },
  });
  return pipeline;
}

function frame(device, queue, uniformBuffer, textureView, sampler, frameId) {
  const layout = pipeline.getBindGroupLayout(0);
  const entries = [
    { binding: 0, resource: { buffer: uniformBuffer } },
    { binding: 1, resource: textureView },
    { binding: 2, resource: sampler },
  ];

  const bindGroup = device.createBindGroup({ layout, entries });

  queue.writeBuffer(uniformBuffer, 0, frameUniformData);
  queue.writeBuffer(uniformBuffer, 256, objectUniformData);
  queue.writeBuffer(uniformBuffer, 512, cameraUniformData);

  return bindGroup;
}
