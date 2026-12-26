const { DestinyEngine } = require("@lichphongthuy/shared-engines");
const ApiError = require("#utils/ApiError.js");
const userRepository = require("#repositories/user.repository.js");
const familyMemberRepository = require("#repositories/familyMember.repository.js");

/**
 * Chuẩn hóa ngữ cảnh bản mệnh cá nhân hóa cho các API SIM & Phi Tinh.
 * - Tái sử dụng 100% DestinyEngine từ `@lichphongthuy/shared-engines` (Deterministic First).
 * - Chống IDOR chặt chẽ: khi truyền `familyMemberId`, bắt buộc đã đăng nhập và kiểm tra
 *   qua `familyMemberRepository.findByIdAndUser(familyMemberId, authUserId)`.
 *
 * @param {string|null} authUserId - UUID người dùng từ `req.user.id` (hoặc null nếu khách vãng lai)
 * @param {{
 *   userProfile?: { dungThan?: string, hyThan?: string, kyThan?: string, menhElement?: string },
 *   birthInfo?: { fullName?: string, birthDate: string, birthHourKnown?: boolean, birthHourKey?: string|null, gender?: string },
 *   useMyProfile?: boolean,
 *   familyMemberId?: string
 * }} payload
 */
async function resolvePersonalizationContext(authUserId, payload = {}) {
  // 1. Dùng hồ sơ bản mệnh của chính chủ tài khoản đang đăng nhập
  if (payload.useMyProfile === true) {
    if (!authUserId) {
      throw ApiError.unauthorized("Yêu cầu đăng nhập để sử dụng hồ sơ bản mệnh cá nhân", {
        code: "AUTH_REQUIRED",
      });
    }

    const profile = await userRepository.findProfileById(authUserId);
    if (!profile) {
      throw ApiError.unauthorized("Không tìm thấy tài khoản người dùng", {
        code: "USER_NOT_FOUND",
      });
    }

    if (!profile.birthDate) {
      throw ApiError.badRequest(
        "Hồ sơ bản mệnh của bạn chưa cập nhật ngày sinh; vui lòng cập nhật tại /api/v1/profile trước",
        { code: "PROFILE_BIRTHDATE_MISSING" }
      );
    }

    const destiny = DestinyEngine.buildDestinyProfile({
      fullName: profile.fullName,
      birthDate: profile.birthDate,
      birthHourKnown: profile.birthHourKnown,
      birthHourKey: profile.birthHourKey,
      gender: profile.gender,
    });

    return {
      source: "self",
      subject: {
        type: "self",
        fullName: profile.fullName,
        birthDate: profile.birthDate,
        birthHourKnown: profile.birthHourKnown,
        birthHourKey: profile.birthHourKey,
        gender: profile.gender,
      },
      destiny,
      simUserProfile: destiny ? destiny.simUserProfile : null,
      phitinhUserProfile: {
        fullName: profile.fullName,
        birthDate: profile.birthDate,
        gender: profile.gender || "male",
      },
    };
  }

  // 2. Dùng hồ sơ người thân (kiểm tra quyền sở hữu chặt chẽ chống IDOR)
  if (payload.familyMemberId) {
    if (!authUserId) {
      throw ApiError.unauthorized("Yêu cầu đăng nhập để tra cứu theo hồ sơ người thân", {
        code: "AUTH_REQUIRED",
      });
    }

    const member = await familyMemberRepository.findByIdAndUser(
      payload.familyMemberId,
      authUserId
    );
    if (!member) {
      // Luôn trả 404 (không phân biệt ID không tồn tại hay thuộc về user khác)
      throw ApiError.notFound("Không tìm thấy hồ sơ người thân", {
        code: "FAMILY_MEMBER_NOT_FOUND",
      });
    }

    const destiny = DestinyEngine.buildDestinyProfile({
      fullName: member.fullName,
      birthDate: member.birthDate,
      birthHourKnown: member.birthHourKnown,
      birthHourKey: member.birthHourKey,
      gender: member.gender,
    });

    return {
      source: "family_member",
      subject: {
        type: "family_member",
        id: member.id,
        fullName: member.fullName,
        relation: member.relation,
        birthDate: member.birthDate,
        birthHourKnown: member.birthHourKnown,
        birthHourKey: member.birthHourKey,
        gender: member.gender,
      },
      destiny,
      simUserProfile: destiny ? destiny.simUserProfile : null,
      phitinhUserProfile: {
        fullName: member.fullName,
        birthDate: member.birthDate,
        gender: member.gender,
      },
    };
  }

  // 3. Truyền ngày giờ sinh trực tiếp trên request (dành cho khách vãng lai / tra nhanh)
  if (payload.birthInfo) {
    const info = payload.birthInfo;
    const destiny = DestinyEngine.buildDestinyProfile(info);

    return {
      source: "birth_info",
      subject: {
        type: "inline",
        fullName: info.fullName || null,
        birthDate: info.birthDate,
        birthHourKnown: info.birthHourKnown,
        birthHourKey: info.birthHourKey,
        gender: info.gender || null,
      },
      destiny,
      simUserProfile: destiny ? destiny.simUserProfile : null,
      phitinhUserProfile: {
        fullName: info.fullName || "Bạn",
        birthDate: info.birthDate,
        gender: info.gender || "male",
      },
    };
  }

  // 4. Truyền trực tiếp bộ Ngũ Hành Dụng/Hỷ/Kỵ Thần cho SIM
  if (payload.userProfile) {
    return {
      source: "explicit_elements",
      subject: null,
      destiny: null,
      simUserProfile: payload.userProfile,
      phitinhUserProfile: null,
    };
  }

  // 5. Không kèm thông tin cá nhân hóa
  return {
    source: "none",
    subject: null,
    destiny: null,
    simUserProfile: null,
    phitinhUserProfile: null,
  };
}

module.exports = {
  resolvePersonalizationContext,
};
