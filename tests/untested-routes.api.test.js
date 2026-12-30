import {after, before, describe, it} from 'node:test';
import assert from 'node:assert/strict';
import {startServer} from './server-helper.js';

describe('Booking API uncovered routes (behavior lock)', () => {
  let server;
  before(async () => {
    server = await startServer();
  });
  after(async () => {
    await server.stop();
  });

  const postBooking = (body) => server.api('/api/bookings', {method: 'POST', body: JSON.stringify(body)});

  function localIsoDate(offsetDays = 0) {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  it('GET /api/rooms without date returns rooms ordered by id without bookedSlots', async () => {
    const res = await server.api('/api/rooms');
    assert.equal(res.status, 200);
    assert.ok(Array.isArray(res.body));
    assert.ok(res.body.length >= 3);

    const ids = res.body.map((room) => room.id);
    assert.deepEqual(ids, [...ids].sort((a, b) => a - b));
    for (const room of res.body) {
      assert.equal(typeof room.name, 'string');
      assert.equal(typeof room.capacity, 'number');
      assert.equal('bookedSlots' in room, false);
    }
  });

  it('GET /api/rooms?date lists only booked slots sorted by start time and excludes cancelled ones', async () => {
    const date = '2032-03-10';
    assert.equal((await postBooking({roomId: 1, owner: 'Nam', title: 'Slot B', date, startTime: '14:00', endTime: '15:00'})).status, 201);
    assert.equal((await postBooking({roomId: 1, owner: 'Nam', title: 'Slot A', date, startTime: '08:00', endTime: '09:00'})).status, 201);
    const toCancel = await postBooking({roomId: 1, owner: 'Nam', title: 'Slot hủy', date, startTime: '11:00', endTime: '12:00'});
    assert.equal(toCancel.status, 201);

    const bookings = (await server.api('/api/bookings?owner=Nam')).body;
    const cancelTarget = bookings.find((b) => b.title === 'Slot hủy' && b.date === date);
    assert.ok(cancelTarget);
    assert.equal((await server.api(`/api/bookings/${cancelTarget.id}/cancel`, {
      method: 'PATCH',
      body: JSON.stringify({scope: 'single'}),
    })).status, 200);

    const rooms = (await server.api(`/api/rooms?date=${date}`)).body;
    const room1 = rooms.find((r) => r.id === 1);
    assert.ok(room1);
    assert.deepEqual(room1.bookedSlots, [
      {startTime: '08:00', endTime: '09:00'},
      {startTime: '14:00', endTime: '15:00'},
    ]);

    const emptyRooms = (await server.api('/api/rooms?date=2032-04-01')).body;
    for (const room of emptyRooms) {
      assert.deepEqual(room.bookedSlots, []);
    }
  });

  it('POST /api/bookings weekly returns 409 when every week conflicts and creates nothing', async () => {
    const startDate = '2032-05-03';
    for (const date of [startDate, '2032-05-10', '2032-05-17']) {
      const blocker = await postBooking({roomId: 2, owner: 'Hà', title: `Chặn ${date}`, date, startTime: '09:00', endTime: '10:00'});
      assert.equal(blocker.status, 201);
    }

    const res = await postBooking({
      roomId: 2,
      owner: 'Nam',
      title: 'Chuỗi trùng toàn bộ',
      date: startDate,
      startTime: '09:00',
      endTime: '10:00',
      repeatWeekly: true,
      weeks: 3,
      skipConflicts: true,
    });
    assert.equal(res.status, 409);
    assert.equal(res.body.error, 'Tất cả các tuần được chọn đều đã có lịch đặt');

    const bookings = (await server.api('/api/bookings')).body;
    const created = bookings.filter((b) => b.title === 'Chuỗi trùng toàn bộ');
    assert.equal(created.length, 0);
  });

  it('cancelling an already cancelled booking answers 200 with no cancelledIds', async () => {
    const date = '2032-06-15';
    assert.equal((await postBooking({roomId: 3, owner: 'Nam', title: 'Hủy hai lần', date, startTime: '09:00', endTime: '10:00'})).status, 201);
    const target = (await server.api('/api/bookings?owner=Nam')).body.find(
      (b) => b.title === 'Hủy hai lần' && b.date === date,
    );
    assert.ok(target);

    const first = await server.api(`/api/bookings/${target.id}/cancel`, {
      method: 'PATCH',
      body: JSON.stringify({scope: 'single'}),
    });
    assert.equal(first.status, 200);
    assert.deepEqual(first.body.cancelledIds, [target.id]);

    const second = await server.api(`/api/bookings/${target.id}/cancel`, {
      method: 'PATCH',
      body: JSON.stringify({scope: 'single'}),
    });
    assert.equal(second.status, 200);
    assert.equal(second.body.status, 'cancelled');
    assert.deepEqual(second.body.cancelledIds, []);

    const after = (await server.api('/api/bookings?owner=Nam')).body.find((b) => b.id === target.id);
    assert.equal(after.status, 'cancelled');
  });

  it('cancel with scope following answers 409 when all occurrences already started', async () => {
    const startDate = localIsoDate(-21);
    const series = await postBooking({
      roomId: 3,
      owner: 'Nam',
      title: 'Chuỗi đã bắt đầu toàn bộ',
      date: startDate,
      startTime: '00:00',
      endTime: '23:59',
      repeatWeekly: true,
      weeks: 3,
    });
    assert.equal(series.status, 201);

    const occurrences = (await server.api('/api/bookings?owner=Nam')).body.filter(
      (b) => b.seriesId === series.body.seriesId,
    );
    assert.equal(occurrences.length, 3);

    const res = await server.api(`/api/bookings/${occurrences[0].id}/cancel`, {
      method: 'PATCH',
      body: JSON.stringify({scope: 'following'}),
    });
    assert.equal(res.status, 409);
    assert.equal(res.body.error, 'Không thể hủy lịch đã bắt đầu hoặc đã qua');

    const after = (await server.api('/api/bookings?owner=Nam')).body.filter(
      (b) => b.seriesId === series.body.seriesId,
    );
    for (const item of after) {
      assert.equal(item.status, 'booked');
    }
  });

  it('cancel accepts POST as well as PATCH', async () => {
    const date = '2032-07-20';
    assert.equal((await postBooking({roomId: 1, owner: 'Nam', title: 'Hủy bằng POST', date, startTime: '09:00', endTime: '10:00'})).status, 201);
    const target = (await server.api('/api/bookings?owner=Nam')).body.find(
      (b) => b.title === 'Hủy bằng POST' && b.date === date,
    );
    assert.ok(target);

    const res = await server.api(`/api/bookings/${target.id}/cancel`, {method: 'POST'});
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.cancelledIds, [target.id]);
  });

  it('rescheduling a booking to its own current slot answers 200', async () => {
    const date = localIsoDate(9);
    assert.equal((await postBooking({roomId: 1, owner: 'Nam', title: 'Đổi trùng chính nó', date, startTime: '09:00', endTime: '10:00'})).status, 201);
    const target = (await server.api('/api/bookings?owner=Nam')).body.find(
      (b) => b.title === 'Đổi trùng chính nó' && b.date === date,
    );
    assert.ok(target);

    const res = await server.api(`/api/bookings/${target.id}/reschedule`, {
      method: 'PATCH',
      body: JSON.stringify({startTime: '09:00', endTime: '10:00'}),
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.startTime, '09:00');
    assert.equal(res.body.endTime, '10:00');
  });

  it('unknown /api path answers 404 with error message', async () => {
    const res = await server.api('/api/does-not-exist');
    assert.equal(res.status, 404);
    assert.equal(res.body.error, 'Không tìm thấy');
  });
});
