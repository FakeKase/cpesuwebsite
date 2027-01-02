import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildTimetable, meetingRows, paint, readColours } from './timetable.js';

const meeting = (cohort, section, room) => ({
  day: 'mon',
  start: '09:00',
  end: '11:00',
  cohort,
  section,
  room,
});

const rowsOf = (courses, compulsory, cohort) => {
  const [course] = buildTimetable({ compulsory, courses }).courses.values();
  return meetingRows(course, cohort).map((r) => [r.sections, r.parts, r.rooms]);
};

test('a picked colour replaces the default one', () => {
  const courses = [
    { code: 'AAA100', name: 'Lab', meetings: [meeting(null, 1, 'R1')] },
    { code: 'BBB100', name: 'Talk', meetings: [meeting(null, 1, 'R2')] },
  ];
  const year = { compulsory: ['AAA100', 'BBB100'], courses };
  const built = buildTimetable(year, { 'AAA100 Lab': '#123abc' });
  assert.deepEqual(
    [...built.courses.values()].map((c) => c.colour),
    ['#123abc', 'orange'],
  );
  assert.deepEqual(paint('#123abc'), { className: 'tt-custom', style: { '--solid': '#123abc' } });
  assert.deepEqual(paint('sky'), { className: 'tt-sky' });
});

test('saved colours that are not colours are dropped', () => {
  const saved = JSON.stringify({ a: 'sky', b: '#A1B2C3', c: 'red', d: ['#000000'], e: '#fff' });
  assert.deepEqual(readColours(saved), { a: 'sky', b: '#A1B2C3' });
  for (const bad of [null, undefined, 'null', '{oops', '7']) {
    assert.deepEqual(readColours(bad), {});
  }
});

test('a class group keeps its section number', () => {
  const courses = [
    { code: 'AAA100', name: 'Lab', meetings: [meeting('A', 1, 'R1'), meeting('B', 2, 'R2')] },
  ];
  assert.deepEqual(rowsOf(courses, ['AAA100'], 'A'), [[[1], [], ['R1']]]);
  assert.deepEqual(rowsOf(courses, ['AAA100'], 'B'), [[[2], [], ['R2']]]);
});

test('module parts are named only when their rooms differ', () => {
  const part = (code, room) => ({
    code,
    name: code,
    module: 'MOD',
    meetings: [meeting(null, 1, room), meeting(null, 2, 'R3')],
  });
  const courses = [part('P1', 'R1'), part('P2', 'R1'), part('P3', 'R2')];
  assert.deepEqual(rowsOf(courses, ['MOD'], null), [
    [[1], ['P1', 'P2'], ['R1']],
    [[1], ['P3'], ['R2']],
    [[2], [], ['R3']],
  ]);
});

test('a section that takes only some module parts keeps their codes', () => {
  const part = (code, section) => ({
    code,
    name: code,
    module: 'MOD',
    meetings: [meeting(null, section, 'R1')],
  });
  const courses = [part('P1', 7), part('P2', 7), part('P3', 8), part('P4', 8)];
  assert.deepEqual(rowsOf(courses, ['MOD'], null), [
    [[7], ['P1', 'P2'], ['R1']],
    [[8], ['P3', 'P4'], ['R1']],
  ]);
});
