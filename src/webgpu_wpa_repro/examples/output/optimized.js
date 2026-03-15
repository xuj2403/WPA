function batchedWriteBuffer(device, queue, targetBuffer, updates) {
  const totalSize = updates.reduce((n, item) => n + item.data.byteLength, 0);
  let offset = 0;
  for (const item of updates) {
    queue.writeBuffer(targetBuffer, item.offset ?? offset, item.data);
    offset += item.data.byteLength;
  }
}

const bindGroupCache = new Map();
function getOrCreateBindGroup(device, layout, entries, cacheKey) {
  if (bindGroupCache.has(cacheKey)) return bindGroupCache.get(cacheKey);
  const bindGroup = device.createBindGroup({ layout, entries });
  bindGroupCache.set(cacheKey, bindGroup);
  return bindGroup;
}

async function init(device) {
  const pipeline = device.createComputePipelineAsync({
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
  const cacheKey = `${frameId}-${textureView.label ?? 'default'}`;
  const entries = [
    { binding: 0, resource: { buffer: uniformBuffer } },
    { binding: 1, resource: textureView },
    { binding: 2, resource: sampler },
  ];

  const bindGroup = getOrCreateBindGroup(device, layout, entries, cacheKey);

  queue.writeBuffer(uniformBuffer, 0, frameUniformData);
  queue.writeBuffer(uniformBuffer, 256, objectUniformData);
  queue.writeBuffer(uniformBuffer, 512, cameraUniformData);

  return bindGroup;
}
