import { Component } from "react";

export class AppErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: "",
    };
    this.handleReset = this.handleReset.bind(this);
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || "Đã xảy ra lỗi không mong muốn khi hiển thị giao diện.",
    };
  }

  componentDidCatch(error, errorInfo) {
    if (typeof console !== "undefined" && typeof console.error === "function") {
      console.error("[AppErrorBoundary]", error, errorInfo);
    }
  }

  componentDidUpdate(prevProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, errorMessage: "" });
    }
  }

  handleReset() {
    this.setState({ hasError: false, errorMessage: "" });
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="container" role="alert">
          <section className="bento-error">
            <span className="bento-surface__eyebrow">Bảo vệ giao diện • ErrorBoundary</span>
            <h1 className="bento-surface__title">Khối giao diện này vừa gặp sự cố tạm thời</h1>
            <p className="bento-surface__desc">{this.state.errorMessage}</p>
            <div className="bento-error__actions">
              <button
                type="button"
                className="bento-surface__chip is-active"
                onClick={this.handleReset}
              >
                Thử tải lại khối này
              </button>
              <a href="/" className="bento-surface__chip">
                Về Trang chủ
              </a>
            </div>
          </section>
        </div>
      );
    }

    return this.props.children;
  }
}

export default AppErrorBoundary;
