export default function LichNgayLoading() {
  return (
    <div
      className="container"
      role="status"
      aria-live="polite"
      aria-label="Đang tải chi tiết Lịch Ngày..."
      style={{ minHeight: "75dvh" }}
    >
      <div className="bento-loader" style={{ minHeight: "75dvh", gap: "2rem" }}>
        <div className="bento-loader__bar bento-loader__bar--sm" />
        <div className="bento-loader__bar bento-loader__bar--lg" />
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(26rem, 1fr))",
            gap: "1.6rem",
            flex: "1 1 auto",
          }}
        >
          <div
            className="bento-loader__bar"
            style={{ height: "100%", minHeight: "34rem", borderRadius: "1.8rem" }}
          />
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "1.4rem",
            }}
          >
            <div
              className="bento-loader__bar"
              style={{ height: "16rem", borderRadius: "1.8rem" }}
            />
            <div
              className="bento-loader__bar"
              style={{ height: "16rem", borderRadius: "1.8rem" }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
