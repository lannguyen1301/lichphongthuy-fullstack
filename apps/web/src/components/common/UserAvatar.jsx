import { useState } from "react";
import { resolveMediaUrl } from "@/config/env.js";
import { computeUserInitials } from "@/hooks/useAuth.jsx";

/**
 * UserAvatar — ảnh đại diện người dùng với fallback chữ cái viết tắt.
 * - Có `avatarUrl` hợp lệ: render <img>; nếu ảnh lỗi tải (file bị xóa / mạng) -> `onError` rơi về initials.
 * - Không có ảnh: hiển thị initials (giữ nguyên giao diện Bento cũ).
 * - `className` do nơi dùng truyền vào (header__profile-avatar, profile-banner__avatar...) để kế thừa kích thước/bo góc.
 * - Tương thích SSR: không đụng window/document khi render.
 */
export function UserAvatar({ user = null, initials, className = "", title, as: Tag = "span" }) {
  const src = resolveMediaUrl(user?.avatarUrl);
  const [failedSrc, setFailedSrc] = useState("");
  const showImage = Boolean(src) && failedSrc !== src;
  const label = initials || computeUserInitials(user);

  const classes = ["user-avatar", showImage ? "user-avatar--has-image" : "", className]
    .filter(Boolean)
    .join(" ");

  return (
    <Tag className={classes} aria-hidden="true" title={title} data-avatar-state={showImage ? "image" : "initials"}>
      {showImage ? (
        <img
          key={src}
          src={src}
          alt=""
          className="user-avatar__img"
          loading="lazy"
          decoding="async"
          draggable="false"
          onError={() => setFailedSrc(src)}
        />
      ) : (
        <span className="user-avatar__initials">{label}</span>
      )}
    </Tag>
  );
}

export default UserAvatar;
