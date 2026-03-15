    // Ensure window object is available
    const data = { "CPU::webgpu-trace": [] };
    const data1={'GPU::submit':[]};
    
    
    
    // getData();
    function saveDataToJson(data) {
        const json = JSON.stringify(data, null, 2);
        const blob = new Blob([json], { type: 'application/json' });
        saveAs(blob, 'gpu_method_calls.json');
        console.log('JSON文件已开始下载。请检查您的下载目录。');
    
    }
    
    
    function monkeyPatchsubmit(obj, methodname) {
        const originalMethod = obj[methodname];
    
        obj[methodname] = function(commandBuffers) {
            const startTime = performance.now();
    
            // Call the original submit method with correct context
            originalMethod.apply(this, [commandBuffers]);
    
            // Handle async completion with onSubmittedWorkDone
            this.onSubmittedWorkDone().then(() => {
                const endTime = performance.now();
                const elapsedTime = endTime - startTime;
    
                // Collect data
                if (!window.data1) {
                    window.data1 = { 'GPU::submit': [] };
                }
    
                window.data1['GPU::submit'].push({
                    name: commandBuffers,
                    start: startTime,
                    duration: elapsedTime
                });
            }).catch((error) => {
                console.error('Error in onSubmittedWorkDone:', error);
            });
        };
      
    }
//在 JavaScript 中，方法是作为对象的属性存在的。这是因为 JavaScript 中的所有函数都是对象的属性，包括内置对象的方法。
//因此，当你要对某个方法进行 Monkey Patch 时，必须通过对象来访问该方法。这也是为什么在进行 Monkey Patch 时，通常需要提供对象和方法名的原因。
    // Monkey patching function
    function monkeyPatch(obj, methodname) {
        const originalMethod = obj[methodname];
    
        obj[methodname] = function(...args) {
            const starttime = performance.now();
            const result = originalMethod.apply(this, args);
            const endtime = performance.now();
    
            // Collect data
            data["CPU::webgpu-trace"].push({
                name: methodname,
                start: starttime,
                duration: endtime - starttime
            });
    
            return result;
        }
    }
    
    // Async monkey patching function
    function asyncMonkeyPatch(obj, methodname) {
        const originalMethod = obj[methodname];
    
        obj[methodname] = async function(...args) {
            const starttime = performance.now();
            const result = await originalMethod.apply(this, args);
            const endtime = performance.now();
    
            // Collect data
            data["CPU::webgpu-trace"].push({
                name: methodname,
                start: starttime,
                duration: endtime - starttime
            });
    
            return result;
        }
    }
    
    // Apply monkey patches to relevant WebGPU methods
    if (navigator.gpu) {
      // GPU
      monkeyPatch(GPU.prototype, 'getPreferredCanvasFormat');
      monkeyPatch(GPU.prototype, 'requestAdapter');

    //GPUDevice
      monkeyPatch(GPUDevice.prototype, 'createBindGroup');
      monkeyPatch(GPUDevice.prototype, 'createBindGroupLayout');
      monkeyPatch(GPUDevice.prototype, 'createBuffer');
      monkeyPatch(GPUDevice.prototype, 'createCommandEncoder');
      monkeyPatch(GPUDevice.prototype, 'createComputePipeline');
      monkeyPatch(GPUDevice.prototype, 'createQuerySet');
      monkeyPatch(GPUDevice.prototype, 'createRenderBundleEncoder');
      monkeyPatch(GPUDevice.prototype, 'createRenderPipeline');
      monkeyPatch(GPUDevice.prototype, 'createSampler');
      monkeyPatch(GPUDevice.prototype, 'createShaderModule');
      monkeyPatch(GPUDevice.prototype, 'createTexture');
      monkeyPatch(GPUDevice.prototype, 'destroy');
      monkeyPatch(GPUDevice.prototype, 'importExternalTexture');
      monkeyPatch(GPUDevice.prototype, 'popErrorScope');
      monkeyPatch(GPUDevice.prototype, 'pushErrorScope'); 
        monkeyPatch(GPUDevice.prototype, 'createPipelineLayout');
        
      //GPUCanvasContext
      monkeyPatch(GPUCanvasContext.prototype, 'configure');
      monkeyPatch(GPUCanvasContext.prototype, 'getCurrentTexture');
      monkeyPatch(GPUCanvasContext.prototype, 'unconfigure');
      
      //GPUCommandBuffer
      monkeyPatch(GPUCommandBuffer.prototype, 'unconfigure');
        
        
        
      //GPUCommandEncoder
      monkeyPatch(GPUCommandEncoder.prototype, 'beginComputePass');
      monkeyPatch(GPUCommandEncoder.prototype, 'beginRenderPass');
      monkeyPatch(GPUCommandEncoder.prototype, 'copyBufferToBuffer');
      monkeyPatch(GPUCommandEncoder.prototype, 'copyBufferToTexture');
      monkeyPatch(GPUCommandEncoder.prototype, 'copyTextureToBuffer');
      monkeyPatch(GPUCommandEncoder.prototype, 'copyTextureToTexture');
      monkeyPatch(GPUCommandEncoder.prototype, 'clearBuffer');
      monkeyPatch(GPUCommandEncoder.prototype, 'resolveQuerySet');
      monkeyPatch(GPUCommandEncoder.prototype, 'finish');
      monkeyPatch(GPUCommandEncoder.prototype, 'GPUObjectBase');
      monkeyPatch(GPUCommandEncoder.prototype, 'GPUCommandsMixin');
      monkeyPatch(GPUCommandEncoder.prototype, 'GPUDebugCommandsMixin');

      //GPUCompilationInfo
      //GPUCompilationMessage
      
      //GPUComputePassEncoder
      monkeyPatch(GPUComputePassEncoder.prototype, 'dispatchWorkgroups');
      monkeyPatch(GPUComputePassEncoder.prototype, 'dispatchWorkgroupsIndirect');
      monkeyPatch(GPUComputePassEncoder.prototype, 'end');
      monkeyPatch(GPUComputePassEncoder.prototype, 'insertDebugMarker');
      monkeyPatch(GPUComputePassEncoder.prototype, 'popDebugGroup');
      monkeyPatch(GPUComputePassEncoder.prototype, 'pushDebugGroup');
      monkeyPatch(GPUComputePassEncoder.prototype, 'setPipeline');
      monkeyPatch(GPUComputePassEncoder.prototype, 'setBindGroup');

      //GPUDevice
      monkeyPatch(GPUDevice.prototype, 'createBindGroup');
      monkeyPatch(GPUDevice.prototype, 'createBindGroupLayout');
      monkeyPatch(GPUDevice.prototype, 'createBuffer');
      monkeyPatch(GPUDevice.prototype, 'createCommandEncoder');
      monkeyPatch(GPUDevice.prototype, 'createComputePipeline');
      monkeyPatch(GPUDevice.prototype, 'createPipelineLayout');
      monkeyPatch(GPUDevice.prototype, 'createQuerySet');
      monkeyPatch(GPUDevice.prototype, 'createRenderBundleEncoder');
      monkeyPatch(GPUDevice.prototype, 'createRenderPipeline');
      monkeyPatch(GPUDevice.prototype, 'createSampler');
      monkeyPatch(GPUDevice.prototype, 'createShaderModule');
      monkeyPatch(GPUDevice.prototype, 'createTexture');
      monkeyPatch(GPUDevice.prototype, 'destroy');
      monkeyPatch(GPUDevice.prototype, 'importExternalTexture');
      monkeyPatch(GPUDevice.prototype, 'popErrorScope');
      monkeyPatch(GPUDevice.prototype, 'pushErrorScope');
      //GPUDeviceInfo
      //GPUError
      //GPUExternalTexture
      //GPUInternalError
      //GPUOutOfMemoryError
      //GPUPipelineError
      //GPUPipelineLayout
      //GPUQuerySet
      monkeyPatch(GPUQuerySet.prototype, 'destroy');
      //GPUQueue
      monkeyPatch(GPUQueue.prototype, 'copyExternalImageToTexture');
      // monkeyPatch(GPUQueue.prototype, 'onSubmittedWorkDone');
      // monkeyPatch(GPUQueue.prototype, 'submit');
      monkeyPatch(GPUQueue.prototype, 'writeBuffer');
      monkeyPatch(GPUQueue.prototype, 'writeTexture');
      //GPURenderBundle
      //GPURenderBundleEncoder
      monkeyPatch(GPURenderBundleEncoder.prototype, 'draw');
      monkeyPatch(GPURenderBundleEncoder.prototype, 'drawIndexed');
      monkeyPatch(GPURenderBundleEncoder.prototype, 'drawIndexedIndirect');
      monkeyPatch(GPURenderBundleEncoder.prototype, 'drawIndirect');
      monkeyPatch(GPURenderBundleEncoder.prototype, 'finish');
      monkeyPatch(GPURenderBundleEncoder.prototype, 'insertDebugMarker');
      monkeyPatch(GPURenderBundleEncoder.prototype, 'popDebugGroup');
      monkeyPatch(GPURenderBundleEncoder.prototype, 'pushDebugGroup');
      monkeyPatch(GPURenderBundleEncoder.prototype, 'setBindGroup');
      monkeyPatch(GPURenderBundleEncoder.prototype, 'setIndexBuffer');
      monkeyPatch(GPURenderBundleEncoder.prototype, 'setPipeline');
      monkeyPatch(GPURenderBundleEncoder.prototype, 'setVertexBuffer');

      //GPURenderPassEncoder
      monkeyPatch(GPURenderPassEncoder.prototype, 'beginOcclusionQuery');
      monkeyPatch(GPURenderPassEncoder.prototype, 'draw');
      monkeyPatch(GPURenderPassEncoder.prototype, 'drawIndexed');
      monkeyPatch(GPURenderPassEncoder.prototype, 'drawIndexedIndirect');
      monkeyPatch(GPURenderPassEncoder.prototype, 'drawIndirect');
      monkeyPatch(GPURenderPassEncoder.prototype, 'end');
      monkeyPatch(GPURenderPassEncoder.prototype, 'endOcclusionQuery');
      monkeyPatch(GPURenderPassEncoder.prototype, 'executeBundles');
      monkeyPatch(GPURenderPassEncoder.prototype, 'insertDebugMarker');
      monkeyPatch(GPURenderPassEncoder.prototype, 'popDebugGroup');
      monkeyPatch(GPURenderPassEncoder.prototype, 'pushDebugGroup');
      monkeyPatch(GPURenderPassEncoder.prototype, 'setBindGroup');
      monkeyPatch(GPURenderPassEncoder.prototype, 'setBlendConstant');
      monkeyPatch(GPURenderPassEncoder.prototype, 'setIndexBuffer');
      monkeyPatch(GPURenderPassEncoder.prototype, 'setPipeline');
      monkeyPatch(GPURenderPassEncoder.prototype, 'setScissorRect');
      monkeyPatch(GPURenderPassEncoder.prototype, 'setStencilReference');
      monkeyPatch(GPURenderPassEncoder.prototype, 'setVertexBuffer');
      monkeyPatch(GPURenderPassEncoder.prototype, 'setViewport');

      //GPURenderPipeline
      monkeyPatch(GPURenderPipeline.prototype, 'getBindGroupLayout');
      //GPUSampler
      //GPUShaderModule
      monkeyPatch(GPUShaderModule.prototype, 'getCompilationInfo');
      //GPUSupportedFeatures
      //GPUSupportedLimits
      //GPUTexture
      monkeyPatch(GPUTexture.prototype, 'createView');
      monkeyPatch(GPUTexture.prototype, 'destroy');
      //GPUTextureView
      //GPUUncapturedErrorEvent
      //GPUValidationError
      
        

        

        // async GPUDevice
      asyncMonkeyPatch(GPUDevice.prototype, 'createComputePipelineAsync');
      asyncMonkeyPatch(GPUDevice.prototype, 'createRenderPipelineAsync');
        // async GPUAdapter
      asyncMonkeyPatch(GPUAdapter.prototype, 'requestAdapter');
      asyncMonkeyPatch(GPUAdapter.prototype, 'requestDevice');
      asyncMonkeyPatch(GPUAdapter.prototype, 'requestAdapterInfo');
      // async GPUBuffer
      asyncMonkeyPatch(GPUBuffer.prototype, 'mapAsync');
    
      monkeyPatchsubmit(GPUQueue.prototype, 'submit');
    
    } else {
        console.log("WebGPU not supported");
    }
    function debugLog(marker) {
      console.log(`Debug Marker: ${marker}`);
    }
    
    function getData() {
        
        // console.log("获得的data值为：",data);
        const newData = { ...data, ...data1, "CPU::CHROME": [] };
        console.log(newData);
        saveDataToJson(newData);
        return newData;
    }
    console.log('11111');
    if (typeof window !== 'undefined') {
        window.data1=data1;
        window.data = data;
        window.getData = getData;
      }
