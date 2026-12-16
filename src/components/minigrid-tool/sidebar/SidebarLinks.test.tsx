import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';

import SidebarLinks from './SidebarLinks';

describe('SidebarLinks', () => {
  const html = renderToStaticMarkup(<SidebarLinks />);

  it('renders every link', () => {
    for (const label of [
      'User Manual',
      'Give Feedback',
      'Contribute to the Project',
    ]) {
      assert.ok(html.includes(label), label);
    }
  });

  it('opens external links safely', () => {
    const anchors = html.match(/<a [^>]*>/g) ?? [];
    assert.equal(anchors.length, 3);
    for (const a of anchors) {
      assert.ok(a.includes('rel="noopener noreferrer"'));
      assert.ok(a.includes('target="_blank"'));
    }
  });
});
