import assert from 'node:assert/strict';

function element() {
  return {
    value: '', checked: false, disabled: false, dataset: {}, textContent: '', listeners: {},
    addEventListener(kind, handler) { this.listeners[kind] = handler; },
    fire(kind = 'click') { this.listeners[kind]?.({ preventDefault() {} }); },
  };
}
const elements = Object.fromEntries([
  'target-form','transfer-resume','career-status','resume-status','ats-status','cover-status',
  'import-ats','import-cover','clear-target','send-ats','send-cover',
].map(id => [id, element()]));
elements['target-form'].elements = { title: element(), company: element(), description: element() };
const values = new Map([
  ['cg_resume_builder_draft_v2', JSON.stringify({data:{name:'Jordan Smith',skills:'Windows',experience:'Resolved tickets'}})],
  ['cg_ats_checker_draft_v2', JSON.stringify({resume:'Existing resume',jobDescription:'Existing posting'})],
  ['cg.coverLetter.draft.v3', JSON.stringify({letterText:'Existing letter',job:{title:'Old role',company:'Old company'}})],
]);
let confirmed = false;
let lastDialog = '';
let route = '';
globalThis.document = { getElementById: id => elements[id] };
globalThis.window = {
  localStorage: {
    getItem: key => values.get(key) ?? null,
    setItem: (key,value) => values.set(key, value),
    removeItem: key => values.delete(key),
  },
  confirm: message => { lastDialog = message; return confirmed; },
  location: { assign: value => { route = value; } },
  addEventListener() {},
};
await import('../tools/career/career.mjs');
assert.equal(elements['resume-status'].textContent, 'Saved resume available');
assert.equal(elements['transfer-resume'].checked, true);
const form = elements['target-form'];
form.elements.title.value = 'Help Desk';
form.elements.company.value = 'Example Co';
form.elements.description.value = 'Windows troubleshooting';
form.fire('submit');
assert.equal(JSON.parse(values.get('cg_career_suite_target_v1')).title, 'Help Desk');
elements['send-ats'].fire();
assert.match(lastDialog, /replace these existing fields/i);
assert.equal(route, '');
assert.equal(JSON.parse(values.get('cg_ats_checker_draft_v2')).resume, 'Existing resume');
confirmed = true;
elements['send-ats'].fire();
assert.equal(route,'/tools/ats/');
assert.match(JSON.parse(values.get('cg_ats_checker_draft_v2')).resume,/Jordan Smith/);
elements['send-cover'].fire();
assert.equal(route,'/tools/cover/');
assert.match(lastDialog,/Your existing letter text will remain unchanged/);
const cover = JSON.parse(values.get('cg.coverLetter.draft.v3'));
assert.equal(cover.letterText,'Existing letter');
assert.equal(cover.basics.name,'Jordan Smith');
assert.equal(cover.job.title,'Help Desk');
elements['clear-target'].fire();
assert.equal(values.has('cg_career_suite_target_v1'),false);
assert.equal(values.has('cg_resume_builder_draft_v2'),true);
assert.equal(values.has('cg_ats_checker_draft_v2'),true);
assert.equal(values.has('cg.coverLetter.draft.v3'),true);
console.log('Career Suite interface event and navigation tests passed.');
