import { test, expect } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'

// Use Edge's normal renderer selection here, unlike the deterministic SwiftShader regression suite.
test.use({ launchOptions: { args: ['--enable-webgl'] } })
test('measure Low quality on this PC with default Edge renderer',async({page})=>{
  test.setTimeout(240000)
  await page.goto('/');await page.getByRole('button',{name:'Launch Pilot Mode'}).click()
  await page.getByLabel('Flight quality').selectOption('Low')
  async function measure(){
    await page.waitForTimeout(1500)
    return page.locator('canvas').evaluate(async(canvas)=>{
      const gl=canvas.getContext('webgl2')!,ext=gl.getExtension('WEBGL_debug_renderer_info')
      const times:number[]=[];let prev=performance.now()
      await new Promise<void>(resolve=>{const frame=(t:number)=>{times.push(t-prev);prev=t;if(times.length<90)requestAnimationFrame(frame);else resolve()};requestAnimationFrame(frame)})
      times.shift();times.sort((a,b)=>a-b)
      return {renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),viewport:[innerWidth,innerHeight],drawingBuffer:[canvas.width,canvas.height],frames:times.length,averageFps:1000/(times.reduce((a,b)=>a+b,0)/times.length),frameMsP50:times[Math.floor(times.length*.5)],frameMsP95:times[Math.floor(times.length*.95)],drawCalls:Number(canvas.dataset.calls),triangles:Number(canvas.dataset.triangles)}
    })
  }
  const space=await measure()
  await page.getByLabel('Expedition').selectOption('lunar');await page.getByRole('button',{name:'Engage warp'}).click()
  await expect(page.getByTestId('flight-state')).toHaveAttribute('data-warp','false',{timeout:45000})
  await page.getByRole('button',{name:'Enter orbit',exact:true}).click();await page.getByRole('button',{name:'Land on Moon'}).click()
  await expect(page.getByTestId('flight-state')).toHaveAttribute('data-surface','walking',{timeout:45000})
  const moon=await measure()
  mkdirSync('reports',{recursive:true});writeFileSync('reports/performance.json',JSON.stringify({captured:new Date().toISOString(),method:'Headless installed Microsoft Edge, default ANGLE renderer; 89 rAF intervals after warmup per scene; Low quality; no FPS pass threshold. Browser touch emulation is not physical mobile testing.',space,moon},null,2))
  expect(space.drawCalls).toBeGreaterThan(0);expect(moon.triangles).toBeGreaterThan(0)
})
