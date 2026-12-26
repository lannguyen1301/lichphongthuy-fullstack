export function PageLoader({ label = "Đang tải không gian Bento..." }) {
  return (
    <div className="container" role="status" aria-live="polite" aria-label={label}>
      <div className="bento-loader">
        <div className="bento-loader__bar bento-loader__bar--sm" />
        <div className="bento-loader__bar bento-loader__bar--lg" />
        <div className="bento-loader__bar bento-loader__bar--md" />
        <div className="bento-loader__bar bento-loader__bar--md" />
      </div>
    </div>
  );
}

export default PageLoader;
