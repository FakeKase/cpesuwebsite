// Course search and filters (#10).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { toSearchRow } from '../src/courses.js';
import { curriculumTag, filterCourses } from '../../shared/course-search.js';

const row = (id, code, name, curriculumYear, extra = {}) => ({
  id, code, name, curriculumYear,
  category: 'วิชาเลือก', reviewCount: 0, averageRating: null, lecturers: [], terms: [],
  ...extra,
});
const all = [
  row(1, 'CPE342', 'Machine Learning', 2564, { averageRating: 4.2, lecturers: ['อ.ก'], terms: ['1/2569'] }),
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
  const tag = (id) => curriculumTag(all.find((c) => c.id === id), all);
  assert.equal(tag(1), 'หลักสูตรเดิม');
  assert.equal(tag(2), null);
  assert.equal(tag(4), 'หลักสูตร 2566');
  assert.equal(tag(5), null);
});

test('a course row carries totals only', () => {
  const result = toSearchRow({
    id: 1, code: 'CPE342', name: 'Machine Learning', curriculumYear: 2564,
    category: { name: 'วิชาเลือก' },
    lecturers: [{ lecturer: { name: 'อ.ก' } }],
    reviews: [
      { rating: 5, term: 1, academicYear: 2569, lecturer: { name: 'อ.ก' } },
      { rating: 4, term: 1, academicYear: 2569, lecturer: null },
      { rating: null, term: null, academicYear: null, lecturer: null },
    ],
  });
  assert.deepEqual(result, {
    id: 1, code: 'CPE342', name: 'Machine Learning', curriculumYear: 2564,
    category: 'วิชาเลือก', reviewCount: 3, averageRating: 4.5, lecturers: ['อ.ก'], terms: ['1/2569'],
  });
});
