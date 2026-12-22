// Run with node progress.mjs. Exercise the engine's actual persistence and day selection without a browser.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const read = f => readFileSync(f, 'utf8');
const engine = read('engine/app.js').replace('\nboot();', '\nwindow.mark = planMark;');
for (const order of [['listen','learn','talk'], ['learn','talk','listen']]) {
  let stored = JSON.stringify({p30:{days:{8:{read:1}},view:0,lv:{},start:''}});
  function load() {
    const window = {addEventListener() {}};
    const context = vm.createContext({window, document:{querySelector(){}, addEventListener(){}},
      localStorage:{getItem:()=>stored,setItem:(key,value)=>stored=value}, navigator:{language:'de'},
      URLSearchParams, location:{search:'?lang=en'}});
    vm.runInContext(read('docs/lt/content.js'),context);
    vm.runInContext(engine,context);
    return window;
  }
  const w = load();
  for (const block of ['cards',...order]) {
    w.mark(1,block);
    assert.equal(JSON.parse(stored).p30.days[1][block],1);
  }
  const {LABAS:app} = load();
  assert.equal(app.planToday(),2);
  assert.equal(app.state().p30.days[8].read,1);
  assert.equal(app.state().p30.view || app.planToday(),1,'completed day should stay visible with its ticks');
  console.log('PASS',order.join(' → '));
}
