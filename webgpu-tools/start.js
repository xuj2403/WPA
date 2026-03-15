const puppeteer = require('puppeteer');

(async () => {
  // 启动 Puppeteer 浏览器
    const browser = await puppeteer.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    
    headless: false,
    protocolTimeout: 900000000,
    //userDataDir: '/home/xj/userdatadir',
    ignoreDefaultArgs: ['--enable-automation'],
    args: [
        '--remote-debugging-port=9222',  // 启用远程调试端口
        '--incognito',  // 启动无痕模式
        '--no-sandbox',  // 禁用沙盒（如果没有安全性问题，可以加速启动）
        '--disable-setuid-sandbox',  // 同样禁用 setuid 沙盒
    ],
});


  // 打开新页面
  const page = await browser.newPage();

  // 设置页面 URL（修改为你的本地或在线 HTML 文件路径）
  const url = 'http://localhost:8888/'; // 替换为实际 URL

  await page.goto(url);
  console.log('清除存储...');
  await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
      indexedDB.deleteDatabase('your_database_name');
  });

  console.log('Page loaded:', url);
  let intervalId;

  // 等待 stats-label 出现并获取内容
  try {
    // 等待 #init-label 元素加载
    await page.waitForSelector('#init-label', { timeout: 60000 });

    // 每 3 秒输出 #init-label 的内容
    intervalId = setInterval(async () => {
      const initLabelContent = await page.$eval('#init-label', (el) => el.innerText);
      console.log('Init Label Content:', initLabelContent);
    }, 3000);
    // 等待 #stats-label 加载并包含 "Tokens used"
    await page.waitForSelector('#stats-label', { timeout: 60000 });
    await page.waitForFunction(
      () => document.querySelector('#stats-label')?.innerText.includes('Tokens used'),
      { timeout: 60000 }
    );

    // 获取 stats 内容
    const statsContent = await page.$eval('#stats-label', (el) => el.innerText);
    console.log('Stats:', statsContent);
    
  } catch (error) {
    console.error('Error waiting for valid stats content:', error);
  }

  // 关闭页面和浏览器
  console.log('Closing browser...');
  await browser.close();
})();
