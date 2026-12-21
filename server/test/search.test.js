// Course search and filters (#10).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { toSearchRow } from '../src/courses.js';
import {
  curriculumTag,
  filterCourses,
  groupByCategory,
  splitMatch,
} from '../../shared/course-search.js';
import { addSearch, readSearches, saveSearch } from '../../shared/recent-searches.js';

const row = (id, code, name, curriculumYear, extra = {}) => ({
  id,
  code,
  name,
  curriculumYear,
  category: 'วิชาเลือก',
  reviewCount: 0,
  averageRating: null,
  lecturers: [],
  terms: [],
  ...extra,
});
const all = [
  row(1, 'CPE342', 'Machine Learning', 2564, {
    averageRating: 4.2,
    lecturers: ['อ.ก'],
    terms: ['1/2569'],
  }),
  row(2, 'CPE342', 'Computer Networks', 2569, { category: 'วิชาบังคับ', averageRating: 3.7 }),
  row(3, 'CPE100', 'Computer Programming for Engineers', 2564),
  row(4, 'CPE112', 'Programming with Data Structures', 2566),
  row(5, 'CPE112', 'Programming with Data Structures', 2564),
];
const ids = (filters) => filterCourses(all, filters).map((c) => c.id);

test('search by code finds every course with it, newest curriculum first', () => {
  assert.deepEqual(ids({ q: 'CPE342' }), [2, 1]);
  assert.deepEqual(ids({ q: ' cpe 34 ' }), [2, 1]);
});

test('search by name ignores case', () => {
  assert.deepEqual(ids({ q: 'machine learn' }), [1]);
  assert.deepEqual(ids({ q: 'CPE999' }), []);
});

test('each filter narrows the list, and filters combine', () => {
  assert.deepEqual(ids({ category: 'วิชาบังคับ' }), [2]);
  assert.deepEqual(ids({ year: '1' }), [3, 4, 5]);
  assert.deepEqual(ids({ lecturer: 'อ.ก' }), [1]);
  assert.deepEqual(ids({ term: '1/2569' }), [1]);
  assert.deepEqual(ids({ rating: '4' }), [1]);
  assert.deepEqual(ids({ rating: '3' }), [2, 1]);
  assert.deepEqual(ids({ year: '3', category: 'วิชาเลือก' }), [1]);
});

test('reused codes are told apart', () => {
  const tag = (id) =>
    curriculumTag(
      all.find((c) => c.id === id),
      all,
    );
  assert.equal(tag(1), 'หลักสูตรเดิม');
  assert.equal(tag(2), null);
  assert.equal(tag(4), 'หลักสูตร 2566');
  assert.equal(tag(5), null);
});

test('a course row carries totals only', () => {
  const result = toSearchRow({
    id: 1,
    code: 'CPE342',
    name: 'Machine Learning',
    curriculumYear: 2564,
    category: { name: 'วิชาเลือก', sortOrder: 2 },
    lecturers: [{ lecturer: { name: 'อ.ก' } }],
    reviews: [
      { rating: 5, term: 1, academicYear: 2569, lecturer: { name: 'อ.ก' } },
      { rating: 4, term: 1, academicYear: 2569, lecturer: null },
      { rating: null, term: null, academicYear: null, lecturer: null },
    ],
  });
  assert.deepEqual(result, {
    id: 1,
    code: 'CPE342',
    name: 'Machine Learning',
    curriculumYear: 2564,
    category: 'วิชาเลือก',
    categoryOrder: 2,
    reviewCount: 3,
    averageRating: 4.5,
    lecturers: ['อ.ก'],
    terms: ['1/2569'],
  });
});

test('all courses are grouped in the set category order, keeping code order', () => {
  const list = [
    row(1, 'CPE100', 'a', 2569, { category: 'ก', categoryOrder: 2 }),
    row(2, 'CPE101', 'b', 2569, { category: 'ข', categoryOrder: 1 }),
    row(3, 'CPE102', 'c', 2569, { category: 'ก', categoryOrder: 2 }),
  ];
  assert.deepEqual(
    groupByCategory(list).map(([name, c]) => [name, c.map((x) => x.id)]),
    [
      ['ข', [2]],
      ['ก', [1, 3]],
    ],
  );
});

test('recent searches keep the last five, newest first, without repeats', () => {
  let list = [];
  for (const q of ['a', 'b', 'c', 'd', 'e', 'f', ' B ', '   ']) list = addSearch(list, q);
  assert.deepEqual(list, ['B', 'f', 'e', 'd', 'c']);
});

test('broken or blocked storage gives an empty list and never throws', () => {
  const stored = (value) => ({
    getItem: () => value,
    setItem: () => {
      throw new Error('full');
    },
  });
  for (const value of [null, 'not json', '{"a":1}'])
    assert.deepEqual(readSearches(stored(value)), []);
  assert.deepEqual(readSearches(stored('["ok",1,null]')), ['ok']);
  assert.deepEqual(readSearches(null), []);
  assert.doesNotThrow(() => saveSearch(stored('[]'), 'x'));
  assert.doesNotThrow(() => saveSearch(null, 'x'));
});

test('the typed words are marked in codes and names', () => {
  assert.deepEqual(splitMatch('CPE342', 'cpe 34', true), ['', 'CPE34', '2']);
  assert.deepEqual(splitMatch('Machine Learning', ' learn '), ['Machine ', 'Learn', 'ing']);
  assert.deepEqual(splitMatch('Machine Learning', 'xyz'), ['Machine Learning', '', '']);
  assert.deepEqual(splitMatch('Machine Learning', '  '), ['Machine Learning', '', '']);
});

test('similar courses: the same course in another curriculum comes first', async () => {
  const { similarity } = await import('../src/courses.js');
  const empty = { name: 'Machine Learning', categoryId: 2, curriculumYear: 2564 };
  const sameCourse = { name: 'machine learning ', categoryId: 2, curriculumYear: 2566 };
  const sameCategoryAndYear = { name: 'Data Mining', categoryId: 2, curriculumYear: 2564 };
  const sameCodeOnly = { name: 'Computer Networks', categoryId: 1, curriculumYear: 2569 };
  assert.ok(similarity(sameCourse, empty) > similarity(sameCategoryAndYear, empty));
  assert.equal(similarity(sameCodeOnly, empty), 0);
});
