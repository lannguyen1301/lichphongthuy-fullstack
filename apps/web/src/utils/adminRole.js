/**
 * Chuẩn hóa kiểm tra vai trò Quản trị viên (tương thích cả 'admin' và 'ADMIN').
 * @param {string | null | undefined} role
 * @returns {boolean}
 */
export function isAdminRole(role) {
  return String(role || "").trim().toLowerCase() === "admin";
}

/**
 * Kiểm tra đối tượng người dùng hiện tại có quyền Quản trị viên hay không.
 * @param {{ role?: string | null } | null | undefined} user
 * @returns {boolean}
 */
export function isAdminUser(user) {
  return Boolean(user && isAdminRole(user.role));
}

export default isAdminUser;
