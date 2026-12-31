import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { highlightCode, renderInline } from '../lib/markdown.mjs';

describe('highlightCode (bash)', () => {
  it('HTML-escapes shell redirections, logical operators, and angle-bracket placeholders', () => {
    const out = highlightCode('echo <token> > .npmrc && cat < in.txt', 'bash');
    assert.ok(!out.includes('<token>'), `raw <token> leaked into HTML: ${out}`);
    assert.ok(out.includes('&lt;token&gt;'), `expected escaped &lt;token&gt;: ${out}`);
    assert.ok(out.includes('&gt;'), `expected escaped &gt;: ${out}`);
    assert.ok(out.includes('&amp;&amp;'), `expected escaped &amp;&amp;: ${out}`);
  });

  it('prevents raw HTML tag injection inside bash code blocks', () => {
    const out = highlightCode('echo <script>alert(1)</script>', 'sh');
    assert.ok(!out.includes('<script>'), `raw <script> tag leaked into HTML: ${out}`);
    assert.ok(out.includes('&lt;script&gt;'), `expected escaped &lt;script&gt;: ${out}`);
  });
});

describe('renderInline', () => {
  it('strips unsafe javascript: and data: URL schemes from markdown links', () => {
    const jsLink = renderInline('[click me](javascript:void)');
    assert.equal(jsLink, 'click me');

    const jsCall = renderInline('[click me](javascript:alert(1))');
    assert.ok(!jsCall.includes('<a '), `expected no anchor for javascript: link, got: ${jsCall}`);
    assert.ok(!jsCall.includes('javascript:'), `expected scheme stripped, got: ${jsCall}`);

    const dataLink = renderInline('[payload](DATA:text/html,<script>boom</script>)');
    assert.ok(!dataLink.includes('<a '), `expected no anchor for data: link, got: ${dataLink}`);
    assert.equal(dataLink, 'payload');
  });

  it('strips protocol-relative links including backslash variants', () => {
    for (const url of [
      '//evil.example/path',
      '/\\evil.example/path',
      '\\/evil.example/path',
      '\\\\evil.example/path',
      '\x01/\\evil.example/path',
    ]) {
      const rendered = renderInline(`[click me](${url})`);
      assert.equal(rendered, 'click me', `expected anchor stripped for ${url}, got: ${rendered}`);
    }
  });

  it('does not corrupt URLs containing underscores with italic emphasis tags', () => {
    const html = renderInline('[Docs](https://example.com/_api_/_index_)');
    assert.equal(
      html,
      '<a href="https://example.com/_api_/_index_" target="_blank" rel="noopener noreferrer">Docs</a>',
    );
  });

  it('does not double-escape apostrophes in link hrefs and still formats bold link labels', () => {
    const html = renderInline("[**O'Reilly**](https://example.com/o'reilly?a=1&b=2)");
    assert.equal(
      html,
      '<a href="https://example.com/o&#39;reilly?a=1&amp;b=2" target="_blank" rel="noopener noreferrer"><strong>O&#39;Reilly</strong></a>',
    );
  });
});
