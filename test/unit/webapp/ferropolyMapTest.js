/**
 * Tests native sizing and resize handling for the Ferropoly map in ferropoly-main.
 * Created: 26.12.2026
 * Copyright: Ferropoly
 */
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const {test} = require('node:test');

const filename = path.join(__dirname, '../../../webapp-v4/common/components/FerropolyMap.vue');
const source = readFileSync(filename, 'utf8');
const scriptMatch = source.match(/<script>([\s\S]*?)<\/script>/);
assert.ok(scriptMatch, 'FerropolyMap should include a script block');
const mapLoader = {getInstance: async () => ({})};
const script = scriptMatch[1]
    .replace(/^import .*;?$/gm, '')
    .replace('export default {', 'return {');
const component = new Function('WmsMapType', 'mapLoader', 'setString', 'getItem', script)(
    () => ({}),
    mapLoader,
    () => {},
    () => 'roadmap'
);

/** Runs a test callback with a temporary window mock and restores the global afterwards. */
async function withMockedWindow(mockWindow, callback) {
  const originalWindow = global.window;
  global.window = mockWindow;
  try {
    return await callback();
  } finally {
    if (originalWindow === undefined) {
      delete global.window;
    } else {
      global.window = originalWindow;
    }
  }
}

test('resizeHandler safely waits for the map element and sizes it from its container', async () => {
  await withMockedWindow({innerHeight: 900, scrollY: 100}, () => {
    const context = {mapElement: null, ySizeReduction: '50'};

    assert.doesNotThrow(() => component.methods.resizeHandler.call(context));

    const mapElement = {
      parentElement: {clientWidth: 720},
      getBoundingClientRect: () => ({top: 150}),
      style: {}
    };
    context.mapElement = mapElement;
    component.methods.resizeHandler.call(context);

    assert.equal(mapElement.style.height, '600px');
    assert.equal(mapElement.style.width, '720px');

    context.ySizeReduction = '800';
    component.methods.resizeHandler.call(context);
    assert.equal(mapElement.style.height, '0px');
  });
});

test('mounted registers resize handling after mount and unmounted removes it', async () => {
  const resizeListeners = [];
  const removedListeners = [];
  const mapElement = {
    parentElement: {clientWidth: 640},
    getBoundingClientRect: () => ({top: 120}),
    style: {}
  };

  await withMockedWindow({
    innerHeight: 900,
    scrollY: 0,
    addEventListener: (eventName, listener) => resizeListeners.push([eventName, listener]),
    removeEventListener: (eventName, listener) => removedListeners.push([eventName, listener])
  }, async () => {
    const context = {
      $refs: {mapElement},
      $emit: () => {},
      mapOptions: {},
      ySizeReduction: '40',
      resizeHandler: component.methods.resizeHandler
    };
    const googleMap = {
      mapTypes: {set: () => {}},
      addListener: () => {},
      getMapTypeId: () => 'roadmap',
      setMapTypeId: () => {}
    };
    const originalGetInstance = mapLoader.getInstance;
    mapLoader.getInstance = async () => ({
      MapTypeId: {ROADMAP: 'roadmap', TERRAIN: 'terrain', SATELLITE: 'satellite'},
      Map: function (element) {
        assert.equal(element, mapElement);
        return googleMap;
      }
    });

    try {
      assert.equal(component.created, undefined);
      await component.mounted.call(context);
      assert.equal(resizeListeners.length, 1);
      assert.deepEqual(resizeListeners[0], ['resize', context.resizeHandler]);
      assert.equal(mapElement.style.height, '740px');
      assert.equal(mapElement.style.width, '640px');

      component.unmounted.call(context);
      assert.deepEqual(removedListeners, [['resize', context.resizeHandler]]);
    } finally {
      mapLoader.getInstance = originalGetInstance;
    }
  });
});