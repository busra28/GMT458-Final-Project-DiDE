const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '../public/app.js'), 'utf8');
const begin = source.indexOf('// GMT458 external navigation fallback (start).');
const end = source.indexOf('// GMT458 external navigation fallback (end).');
assert.ok(begin >= 0 && end > begin);

function setup(fetchImpl, lang = 'en') {
  let calls = 0;
  const navigations = [];
  class Element {
    constructor(tag) { this.tag = tag; this.children = []; this.style = {}; this.attrs = {}; this.isConnected = false; }
    appendChild(child) { this.children.push(child); }
    insertBefore(child) { this.children.unshift(child); }
    get firstChild() { return this.children[0]; }
    setAttribute(k,v) { this.attrs[k] = v; }
  }
  const sandbox = {
    URL, AbortController, setTimeout, clearTimeout, queueMicrotask, console,
    document: { createElement: tag => new Element(tag) },
    window: { getLanguage: () => lang },
    t: s => s, escapeHtml: s => s, _navIcon: () => '',
    startNavigation: (...args) => navigations.push(args),
    fetch: async (...args) => { calls++; return fetchImpl(...args); }
  };
  const api = vm.runInNewContext(source.slice(begin, end) + '\n({ gmt458ExternalRouteUrl, gmt458GetRouteStatus, addRouteButtonsToPopup, gmt458RefreshPopupRouting })', sandbox);
  const content = new Element('div');
  const create = (coords = { latitude: 45.4642, longitude: 9.19 }) => {
    api.addRouteButtonsToPopup(content, coords);
    return content.firstChild;
  };
  return { api, create, content, calls: () => calls, navigations };
}
const response = services => ({ ok: true, json: async () => ({ ok: true, services }) });
const click = { preventDefault() {}, stopPropagation() {} };

test('validates destination and creates external directions without origin or user data', () => {
  const {api} = setup(() => { throw new Error('unexpected fetch'); });
  for (const [mode, expected] of [['foot','walking'],['bike','bicycling'],['car','driving']]) {
    const url = new URL(api.gmt458ExternalRouteUrl(mode,45.4642,9.19));
    assert.equal(url.origin,'https://www.google.com');
    assert.equal(url.pathname,'/maps/dir/');
    assert.equal(url.searchParams.get('api'),'1');
    assert.equal(url.searchParams.get('destination'),'45.4642,9.19');
    assert.equal(url.searchParams.get('travelmode'),expected);
    assert.equal(url.searchParams.has('origin'),false);
  }
  for (const args of [['plane',1,1],['foot',91,0],['car',0,-181],['foot',NaN,1]]) assert.equal(api.gmt458ExternalRouteUrl(...args),null);
});
test('disabled services show explicit fallback and creation makes no network calls', async () => {
  const h = setup(async url => { assert.equal(url,'/api/route/status'); return response({foot:false,bike:false,car:false}); });
  const row = h.create();
  assert.equal(h.calls(),0);
  assert.ok(row.children[2].children.every(b => b.disabled));
  await row.gmt458RefreshRoute();
  assert.equal(h.calls(),1);
  assert.match(row.children[1].textContent,/unavailable/);
  assert.ok(row.children[2].children.every(b => b.disabled));
  for (const a of row.children[4].children) {
    assert.equal(a.target,'_blank'); assert.equal(a.rel,'noopener noreferrer');
    assert.ok(a.href.startsWith('https://www.google.com/maps/dir/'));
  }
  assert.deepEqual(h.navigations,[]);
});
test('partial service availability preserves native navigation only for available modes', async () => {
  const h = setup(async () => response({foot:true,bike:false,car:true}));
  const row = h.create();
  await row.gmt458RefreshRoute();
  const [foot,bike,car] = row.children[2].children;
  assert.equal(foot.disabled,false); assert.equal(bike.disabled,true); assert.equal(car.disabled,false);
  await foot.onclick(click);
  assert.deepEqual(h.navigations,[['foot',45.4642,9.19]]);
  assert.match(row.children[1].textContent,/Some/);
});
test('failed or malformed response does not start location-dependent routing', async () => {
  for (const impl of [async () => {throw new Error('offline');},async () => response({foot:true,bike:'false',car:true})]) {
    const h = setup(impl);
    const row = h.create();
    await row.gmt458RefreshRoute();
    assert.match(row.children[1].textContent,/could not be verified/);
    assert.ok(row.children[2].children.every(b=>b.disabled));
    assert.deepEqual(h.navigations,[]);
  }
});
test('concurrent popup status calls share one request and short-lived cache', async () => {
  const h = setup(async () => response({foot:true,bike:true,car:true}));
  const row = h.create();
  await Promise.all([row.gmt458RefreshRoute(),row.gmt458RefreshRoute(),h.api.gmt458GetRouteStatus()]);
  await row.gmt458RefreshRoute();
  assert.equal(h.calls(),1);
  assert.ok(row.children[2].children.every(b=>!b.disabled));
});
test('invalid coordinates do not create popup links; Turkish labels are localized', async () => {
  const h = setup(async () => response({foot:false,bike:false,car:false}), 'tr');
  assert.equal(h.create({latitude:'',longitude:9}),undefined);
  const row = h.create();
  await row.gmt458RefreshRoute();
  assert.match(row.children[1].textContent,/kullanılamıyor/);
  assert.match(row.children[3].textContent,/Harici yol tarifi/);
});
