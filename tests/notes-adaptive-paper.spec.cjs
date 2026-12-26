'use strict';
const {test,expect}=require('@playwright/test');
const {submitSheet}=require('./sheet-helper.cjs');
test.use({viewport:{width:1024,height:900},hasTouch:true});
async function openNotes(page){
  await page.emulateMedia({colorScheme:'light'});
  await page.goto('/');
  await page.locator('[data-tab="brainstorm"]').click();
  await page.locator('#newProject').click();
  await submitSheet(page,'Adaptive paper QA');
  await page.locator('[data-v919-project-open="notes"]').click();
}
async function choosePaper(page,mode,color){
  await page.locator('#v811PageList .v811-page-rename').first().click();
  await page.locator('#v76PaperAppearance').click();
  await page.getByLabel('Paper appearance',{exact:true}).selectOption(mode);
  if(color)await page.getByLabel('Paper color',{exact:true}).fill(color);
  await submitSheet(page);
}
test('device appearance updates paper, graph lines, text and neutral ink without editing the saved page',async({page})=>{
  await openNotes(page);
  const surface=page.locator('#v76Surface'),ink=page.locator('#v76Ink path');
  await page.locator('#v928Paper').click();
  await page.evaluate(()=>{
    const b=window.BlueprintNotesBridge,c=b.current();
    c.page.strokes=[
      {id:'black',color:'#111111',width:3,points:[{x:50,y:100},{x:140,y:100}]},
      {id:'pressure',color:'#ffffff',width:3,points:[{x:50,y:130,p:.5},{x:140,y:130,p:.5}]},
      {id:'red',color:'#d73537',width:3,points:[{x:50,y:160},{x:140,y:160}]}
    ];
    b.persist();b.strokesView(c.page);
  });
  const snapshot=await page.evaluate(()=>JSON.stringify(window.BlueprintNotesBridge.current().page));
  await expect(surface).toHaveCSS('background-color','rgb(255, 255, 255)');
  await expect(ink.nth(0)).toHaveCSS('stroke','rgb(17, 17, 17)');
  await page.emulateMedia({colorScheme:'dark'});
  await expect(surface).toHaveCSS('background-color','rgb(23, 27, 34)');
  await expect(ink.nth(0)).toHaveCSS('stroke','rgb(244, 245, 247)');
  await expect(ink.nth(1)).toHaveCSS('fill','rgb(244, 245, 247)');
  await expect(ink.nth(2)).toHaveCSS('stroke','rgb(215, 53, 55)');
  await expect(surface.locator('.v76-rich').first()).toHaveCSS('color','rgb(244, 245, 247)');
  await expect(surface).toHaveCSS('background-image',/156, 190, 232/);
  await page.locator('#v928Focus').click();
  await expect(page.locator('#v815ZoomViewport')).toHaveCSS('background-color','rgb(23, 27, 34)');
  await page.emulateMedia({colorScheme:'light'});
  await expect(surface).toHaveCSS('background-color','rgb(255, 255, 255)');
  await expect(ink.nth(0)).toHaveCSS('stroke','rgb(17, 17, 17)');
  expect(await page.evaluate(()=>JSON.stringify(window.BlueprintNotesBridge.current().page))).toBe(snapshot);
});
test('individual paper override persists, custom color chooses readable ink, and Automatic restores the device',async({page})=>{
  await openNotes(page);
  const surface=page.locator('#v76Surface');
  await choosePaper(page,'custom','#202f45');
  await expect(surface).toHaveCSS('background-color','rgb(32, 47, 69)');
  await expect(surface.locator('.v76-rich').first()).toHaveCSS('color','rgb(244, 245, 247)');
  await page.emulateMedia({colorScheme:'dark'});
  await choosePaper(page,'light');
  await expect(surface).toHaveCSS('background-color','rgb(255, 255, 255)');
  await page.reload();
  await page.locator('[data-tab="brainstorm"]').click();
  await page.locator('[data-v6-project]').filter({hasText:'Adaptive paper QA'}).click();
  await page.locator('[data-v919-project-open="notes"]').click();
  await expect(surface).toHaveCSS('background-color','rgb(255, 255, 255)');
  await choosePaper(page,'auto');
  await expect(surface).toHaveCSS('background-color','rgb(23, 27, 34)');
  expect(await page.evaluate(()=>window.BlueprintNotesBridge.current().page.paperAppearance)).toBeUndefined();
});
