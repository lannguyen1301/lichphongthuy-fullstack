import { useMemo, useState } from "react";
import { BentoPicker, SlidingPills } from "@/components/bento/index.js";
import ConfirmDialog from "@/components/common/ConfirmDialog.jsx";
import { FormAlert } from "@/components/forms/index.js";
import FamilyMemberCard from "@/features/profile/components/FamilyMemberCard.jsx";
import FamilyMemberFormModal from "@/features/profile/components/FamilyMemberFormModal.jsx";
import {
  FAMILY_SORT_OPTIONS,
  MAX_FAMILY_MEMBERS,
} from "@/features/profile/schemas/profile.schema.js";
import {
  useDeleteFamilyMemberMutation,
  useGetFamilyMemberStatsQuery,
  useListFamilyMembersQuery,
} from "@/store/api/familyMemberApi.js";
import { resolveErrorMessage } from "@/utils/errorMessages.js";

export function FamilyMembersPanel() {
  const [relationFilter, setRelationFilter] = useState("all");
  const [sortBy, setSortBy] = useState("createdAt_desc");
  const [feedback, setFeedback] = useState({ type: "success", message: "" });

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingMember, setEditingMember] = useState(null);
  const [deletingMember, setDeletingMember] = useState(null);

  const { data: statsData } = useGetFamilyMemberStatsQuery();
  const {
    data: listData,
    isLoading,
    isFetching,
    error: listError,
  } = useListFamilyMembersQuery({
    page: 1,
    limit: MAX_FAMILY_MEMBERS,
    relation: relationFilter === "all" ? undefined : relationFilter,
    sort: sortBy,
  });

  const [deleteMember, { isLoading: isDeleting }] = useDeleteFamilyMemberMutation();

  const totalAllMembers = statsData?.total ?? listData?.meta?.total ?? 0;
  const isLimitReached = totalAllMembers >= MAX_FAMILY_MEMBERS;
  const items = listData?.items || [];

  const relationPillOptions = useMemo(() => {
    const base = [{ value: "all", label: `Tất cả (${statsData?.total ?? items.length})` }];
    const byRel = Array.isArray(statsData?.byRelation) ? statsData.byRelation : [];
    for (const entry of byRel) {
      if (entry?.relation) {
        base.push({
          value: entry.relation,
          label: `${entry.relation} (${entry.count})`,
        });
      }
    }
    return base;
  }, [statsData, items.length]);

  const handleOpenCreate = () => {
    if (isLimitReached) return;
    setEditingMember(null);
    setIsFormOpen(true);
  };

  const handleOpenEdit = (member) => {
    setEditingMember(member);
    setIsFormOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!deletingMember?.id) return;
    setFeedback({ type: "info", message: "" });
    try {
      const res = await deleteMember(deletingMember.id).unwrap();
      setDeletingMember(null);
      if (
        relationFilter !== "all" &&
        items.length <= 1
      ) {
        setRelationFilter("all");
      }
      setFeedback({
        type: "success",
        message: res?.message || "Đã xóa hồ sơ người thân.",
      });
    } catch (err) {
      setDeletingMember(null);
      setFeedback({
        type: "error",
        message: resolveErrorMessage(err),
      });
    }
  };

  return (
    <div className="profile-tabpanel" role="tabpanel" aria-labelledby="tab-btn-nguoi-than">
      <header className="profile-panel-head">
        <div>
          <h2 className="profile-panel-head__title">
            Quản lý Hồ sơ Người thân ({totalAllMembers}/{MAX_FAMILY_MEMBERS})
          </h2>
          <p className="profile-panel-head__sub">
            Lưu thông tin ngày sinh của gia đình &amp; đối tác để đối chiếu nhanh xung hợp, chọn ngày
            dụng sự và tra cứu Bát Tự.
          </p>
        </div>

        <button
          type="button"
          className="btn profile-btn-primary"
          onClick={handleOpenCreate}
          disabled={isLimitReached}
        >
          <span>{isLimitReached ? `Đã đạt tối đa ${MAX_FAMILY_MEMBERS} hồ sơ` : "+ Thêm người thân"}</span>
        </button>
      </header>

      {isLimitReached ? (
        <FormAlert
          variant="profile"
          type="warning"
          message={`Tài khoản đã đạt giới hạn tối đa ${MAX_FAMILY_MEMBERS} hồ sơ người thân. Hãy xóa bớt hồ sơ cũ nếu cần thêm người mới.`}
        />
      ) : null}

      <FormAlert variant="profile" type={feedback.type} message={feedback.message} />

      {listError ? (
        <FormAlert
          variant="profile"
          type="error"
          message={resolveErrorMessage(listError)}
        />
      ) : null}

      {totalAllMembers > 0 ? (
        <div className="profile-birth-controls">
          <div style={{ flex: "1 1 32rem", minWidth: 0 }}>
            <SlidingPills
              options={relationPillOptions}
              value={relationFilter}
              onChange={setRelationFilter}
              size="sm"
              roleMode="radiogroup"
              ariaLabel="Lọc người thân theo mối quan hệ"
            />
          </div>

          <div style={{ flex: "0 0 21rem", minWidth: "19rem" }}>
            <BentoPicker
              value={sortBy}
              options={FAMILY_SORT_OPTIONS}
              size="sm"
              align="right"
              onChange={setSortBy}
              ariaLabel="Sắp xếp danh sách người thân"
            />
          </div>
        </div>
      ) : null}

      <div
        className="profile-family-grid"
        aria-busy={isLoading || isFetching ? "true" : "false"}
      >
        {isLoading ? (
          <div className="profile-empty">Đang tải danh sách hồ sơ người thân...</div>
        ) : items.length === 0 ? (
          <div className="profile-empty">
            <p>
              {relationFilter !== "all"
                ? `Không có hồ sơ nào thuộc nhóm "${relationFilter}".`
                : "Bạn chưa thêm hồ sơ người thân nào. Nhấn '+ Thêm người thân' để bắt đầu lưu trữ đồng bộ."}
            </p>
          </div>
        ) : (
          items.map((member) => (
            <FamilyMemberCard
              key={member.id}
              member={member}
              onEdit={handleOpenEdit}
              onDelete={setDeletingMember}
            />
          ))
        )}
      </div>

      <FamilyMemberFormModal
        open={isFormOpen}
        editingMember={editingMember}
        onClose={() => setIsFormOpen(false)}
        onSaved={(msg) => setFeedback({ type: "success", message: msg })}
      />

      <ConfirmDialog
        open={Boolean(deletingMember)}
        onClose={() => setDeletingMember(null)}
        onConfirm={handleConfirmDelete}
        isLoading={isDeleting}
        category="Xóa hồ sơ Người thân"
        title={deletingMember ? `Xóa hồ sơ "${deletingMember.fullName}"?` : "Xóa hồ sơ?"}
        description="Hồ sơ người thân này sẽ bị xóa vĩnh viễn khỏi tài khoản của bạn và không thể hoàn tác."
        confirmLabel="Xóa hồ sơ"
      />
    </div>
  );
}

export default FamilyMembersPanel;
