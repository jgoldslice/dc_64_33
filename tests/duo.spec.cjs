const {test,expect}=require('@playwright/test');
const folded={width:440,height:590}, wide={width:890,height:626}, portrait={width:626,height:890};
test.use({viewport:folded,hasTouch:true,isMobile:true,userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 27_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148'});
test.beforeEach(async({page})=>{
  await page.goto('/');
  await expect(page.locator('#openingOverlay')).toBeHidden();
});
test('one dock, remembered labels and independent view choices',async({page})=>{
  const nav=page.locator('.bottom-nav');
  await expect(page.locator('#today')).toBeVisible();
  await page.setViewportSize(wide);
  await expect(page.locator('#week')).toBeVisible();
  await expect(nav).toHaveCSS('flex-direction','column');
  await expect(nav.locator('[data-tab]:visible')).toHaveCount(3);
  await page.locator('#duoLabels').click();
  await expect(nav.locator('[data-tab=week] span')).toBeVisible();
  await expect.poll(async()=> (await nav.boundingBox()).x >=
    await page.locator('main').evaluate(el=>el.getBoundingClientRect().right)).toBe(true);
  await page.locator('#duoView').selectOption('today');
  await page.setViewportSize(portrait);
  await expect(nav).toHaveCSS('flex-direction','row');
  await page.setViewportSize({width:350,height:630});
  await expect(page.locator('#duoView')).toHaveValue('auto');
  await page.setViewportSize(wide);
  await expect(page.locator('#duoView')).toHaveValue('today');
  await expect(page.locator('#duoLabels')).toHaveAttribute('aria-pressed','true');
});
test('Quick Add draft survives folding, cancel resumes auto without a task write',async({page})=>{
  const before=await page.evaluate(()=>JSON.stringify(state.tasks));
  await page.locator('#bpQuickAdd').click();
  await page.locator('[data-bp-quick-kind=task]').click();
  const title=page.locator('#modalFields [name=title]');
  await title.fill('Keep my draft');
  await page.setViewportSize(wide);
  await expect(title).toHaveValue('Keep my draft');
  await expect(page.locator('#today')).toHaveClass(/active/);
  await page.locator('#cancelModal').click();
  await expect(page.locator('#week')).toBeVisible();
  expect(await page.evaluate(()=>JSON.stringify(state.tasks))).toBe(before);
});
test('context and immersive chrome survive resize under reduced motion',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.setViewportSize(wide);
  await page.locator('[data-tab=myplan]').click();
  await expect(page.locator('#duoAction')).toHaveAccessibleName('Design week');
  await page.locator('#duoAction').click();
  await expect(page.locator('.wb-sheet')).toBeVisible();
  await page.setViewportSize(folded);
  await expect(page.locator('.wb-sheet')).toBeVisible();
  await page.evaluate(()=>BlueprintWeekly.close());
  await page.setViewportSize(wide);
  await expect(page.locator('#myplan')).toHaveClass(/active/);
  await page.locator('[data-tab=brainstorm]').click();
  await expect(page.locator('#duoAction')).toHaveAccessibleName('New project');
  await page.evaluate(()=>document.body.classList.add('v928-notes-focus'));
  await expect(page.locator('.bottom-nav')).toBeHidden();
  await page.evaluate(()=>document.body.classList.remove('v928-notes-focus'));
  await expect(page.locator('.bottom-nav')).toBeVisible();
});
