// Dòng vị trí học: Tòa - Lầu - Phòng, kế bên là tiết học (từ tiết mấy đến tiết mấy).
export function Place({
  building,
  floor,
  room,
  from,
  to,
}: {
  building: string;
  floor: number;
  room: string;
  from?: number;
  to?: number;
}) {
  return (
    <div className="place-row">
      <div className="place-main">
        <span>
          Tòa <b>{building}</b>
        </span>
        <span>
          Lầu <b>{floor}</b>
        </span>
        <span>
          Phòng <b>{room}</b>
        </span>
      </div>
      {from != null && to != null && (
        <span className="period-chip">
          Tiết {from}–{to}
        </span>
      )}
    </div>
  );
}
