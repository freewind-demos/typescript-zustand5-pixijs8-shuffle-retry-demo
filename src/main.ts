import './style.css';
import { initRenderer } from './renderer';

async function main() {
  console.log('糖果消消乐 - 重排死局处理 Demo');
  console.log('技术栈: TypeScript, Zustand 5, Pixi.js 8, GSAP 3');
  console.log('');
  console.log('功能说明:');
  console.log('- 当所有可能的移动都无法产生匹配时，判定为死局');
  console.log('- 检测到死局后自动进行重排');
  console.log('- 重排后如果仍然没有有效匹配，继续重排');
  console.log('- 直到找到有效布局或达到最大重排次数后重建网格');
  console.log('');
  console.log('点击两个相邻糖果进行交换，尝试产生匹配消除');

  await initRenderer();
}

main();
