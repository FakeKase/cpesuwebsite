import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  MAX_REPORT_DETAILS,
  REPORT_REASONS,
  cleanReportDetails,
  isReportReason,
} from '../../shared/report-rules.js';

test('report reasons are the 5 expected Thai options', () => {
  assert.equal(REPORT_REASONS.length, 5);
  assert.ok(isReportReason('ข้อความหยาบคาย หรือโจมตีบุคคล'));
  assert.ok(isReportReason('อื่น ๆ'));
  assert.ok(!isReportReason(''));
  assert.ok(!isReportReason('ไม่ชอบวิชานี้'));
  assert.ok(!isReportReason(null));
});

test('cleanReportDetails normalizes line breaks, drops nulls and blanks', () => {
  assert.equal(cleanReportDetails(undefined), null);
  assert.equal(cleanReportDetails('   \r\n  '), null);
  assert.equal(cleanReportDetails('\u0000'), null);
  assert.equal(cleanReportDetails('  มีคำหยาบ\r\nบรรทัดสอง\u0000  '), 'มีคำหยาบ\nบรรทัดสอง');
  assert.equal('ก'.repeat(MAX_REPORT_DETAILS).length, 500);
});
