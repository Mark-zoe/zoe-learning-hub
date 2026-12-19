import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { LessonBody } from '../../src/components/lesson-body';

function render(content: string) {
  return renderToStaticMarkup(createElement(LessonBody, { content }));
}

test('numbered sections keep their typed numbers even when separated by paragraphs', () => {
  const html = render('1. GOVERNMENT AS AN INSTITUTION\nBody text.\n\n2. GOVERNMENT AS A PROCESS\nMore text.\n\n3. GOVERNMENT AS AN ACADEMIC SUBJECT');
  assert.match(html, /<li value="1">GOVERNMENT AS AN INSTITUTION<\/li>/);
  assert.match(html, /<li value="2">GOVERNMENT AS A PROCESS<\/li>/);
  assert.match(html, /<li value="3">GOVERNMENT AS AN ACADEMIC SUBJECT<\/li>/);
});

test('consecutive numbered lines share one ordered list with matching values', () => {
  const html = render('1. Alpha\n2. Beta\n10. Ten');
  assert.match(html, /<ol><li value="1">Alpha<\/li><li value="2">Beta<\/li><li value="10">Ten<\/li><\/ol>/);
});

test('a lone number line without text stays a visible paragraph', () => {
  const html = render('1.');
  assert.match(html, /<p>1\.<\/p>/);
});

test('bullets and headings still render', () => {
  const html = render('## Section\n- One\n- Two');
  assert.match(html, /<h2>Section<\/h2>/);
  assert.match(html, /<ul><li>One<\/li><li>Two<\/li><\/ul>/);
});
