import { describe, expect, it } from 'vitest';
import {
  addHistoryRecord,
  clearAllHistory,
  deleteHistoryRecord,
  filterHistoryRecords,
  listHistory,
} from '../services/historyStorage';

describe('Communication History Storage (Guest Mode)', () => {
  it('saves, lists, filters, deletes individual records, and clears all history', async () => {
    const initial = await listHistory(null);
    expect(initial.records).toEqual([]);

    const r1 = await addHistoryRecord(
      {
        gesture_id: 'thumbs_up',
        gesture_name: 'THUMBS UP',
        gesture_symbol: '👍',
        recognized_message: 'Yes, everything is okay.',
        confidence_score: 0.94,
      },
      null,
    );

    const r2 = await addHistoryRecord(
      {
        gesture_id: 'shaka',
        gesture_name: 'SHAKA GESTURE',
        gesture_symbol: '🤙',
        recognized_message: 'Please call me.',
        confidence_score: 0.89,
      },
      null,
    );

    const listed = await listHistory(null);
    expect(listed.records).toHaveLength(2);
    expect(listed.records[0].id).toBe(r2.record.id);
    expect(listed.records[1].id).toBe(r1.record.id);

    const searchCall = filterHistoryRecords(listed.records, {
      search: 'call',
      gestureId: 'all',
    });
    expect(searchCall).toHaveLength(1);
    expect(searchCall[0].gesture_id).toBe('shaka');

    const filterThumbs = filterHistoryRecords(listed.records, {
      search: '',
      gestureId: 'thumbs_up',
    });
    expect(filterThumbs).toHaveLength(1);
    expect(filterThumbs[0].recognized_message).toBe('Yes, everything is okay.');

    await deleteHistoryRecord(r1.record.id, null);
    const afterDelete = await listHistory(null);
    expect(afterDelete.records).toHaveLength(1);
    expect(afterDelete.records[0].id).toBe(r2.record.id);

    await clearAllHistory(null);
    const afterClear = await listHistory(null);
    expect(afterClear.records).toEqual([]);
  });
});
