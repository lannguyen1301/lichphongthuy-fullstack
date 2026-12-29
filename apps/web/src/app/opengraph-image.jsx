import { ImageResponse } from "next/og";

export const alt =
  "Lịch Phong Thủy — Lịch Vạn Niên, Kỳ Môn Độn Giáp, Huyền Không Phi Tinh & Phong Thủy SIM";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "44px",
          background: "linear-gradient(135deg, #12100D 0%, #1B1813 52%, #100F0C 100%)",
          color: "#F6EFE0",
        }}
      >
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "48px 56px",
            borderRadius: "28px",
            border: "2px solid rgba(212, 175, 55, 0.48)",
            background: "rgba(22, 19, 15, 0.85)",
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              maxWidth: "700px",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                alignSelf: "flex-start",
                padding: "8px 18px",
                borderRadius: "999px",
                border: "1px solid rgba(212, 175, 55, 0.55)",
                background: "rgba(212, 175, 55, 0.12)",
                color: "#E7C873",
                fontSize: "20px",
                fontWeight: 700,
                letterSpacing: "2px",
                marginBottom: "24px",
              }}
            >
              LICHPHONGTHUY.VN • GMT+7
            </div>

            <div
              style={{
                display: "flex",
                fontSize: "62px",
                fontWeight: 800,
                lineHeight: 1.15,
                color: "#FAF3E3",
                letterSpacing: "-0.5px",
                marginBottom: "18px",
              }}
            >
              Lịch Phong Thủy
            </div>

            <div
              style={{
                display: "flex",
                fontSize: "28px",
                fontWeight: 500,
                lineHeight: 1.45,
                color: "#D6CBB8",
                marginBottom: "32px",
              }}
            >
              Lịch Vạn Niên Âm Dương • Kỳ Môn • Phi Tinh • Phong Thủy SIM
            </div>

            <div
              style={{
                display: "flex",
                flexDirection: "row",
                flexWrap: "wrap",
                gap: "12px",
              }}
            >
              {["24 Tiết Khí", "Bát Tự", "64 Quẻ Dịch", "Ngày Này Năm Xưa"].map((item) => (
                <div
                  key={item}
                  style={{
                    display: "flex",
                    padding: "8px 16px",
                    borderRadius: "12px",
                    border: "1px solid rgba(212, 175, 55, 0.32)",
                    background: "rgba(255, 248, 230, 0.04)",
                    color: "#E5CFA0",
                    fontSize: "19px",
                    fontWeight: 600,
                  }}
                >
                  {item}
                </div>
              ))}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: "268px",
              height: "268px",
              borderRadius: "56px",
              border: "2px solid rgba(212, 175, 55, 0.55)",
              background: "linear-gradient(145deg, #1E1A14 0%, #12100D 100%)",
            }}
          >
            <svg width="204" height="204" viewBox="0 0 512 512" fill="none">
              <rect
                x="36"
                y="52"
                width="440"
                height="424"
                rx="88"
                stroke="#D4AF37"
                strokeWidth="16"
              />
              <line x1="76" y1="142" x2="436" y2="142" stroke="#D4AF37" strokeWidth="10" />
              <rect x="156" y="22" width="28" height="60" rx="14" fill="#D4AF37" />
              <rect x="328" y="22" width="28" height="60" rx="14" fill="#D4AF37" />
              <circle cx="256" cy="304" r="128" stroke="#E7C873" strokeWidth="14" />
              <circle
                cx="256"
                cy="304"
                r="92"
                stroke="#C9A24D"
                strokeOpacity="0.55"
                strokeWidth="6"
              />
              <polygon points="256,184 284,304 228,304" fill="#F3DC99" />
              <polygon points="256,424 284,304 228,304" fill="#8C6B23" />
              <circle cx="256" cy="304" r="22" fill="#15130F" stroke="#F3DC99" strokeWidth="10" />
            </svg>
          </div>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
