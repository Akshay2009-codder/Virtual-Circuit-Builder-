import { useState } from "react";

function EyeIcon({ size = 17 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function EyeOffIcon({ size = 17 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
      <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c6.5 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
      <path d="M6.61 6.61A13.52 13.52 0 0 0 2 12s3.5 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
      <line x1="2" y1="2" x2="22" y2="22" />
    </svg>
  );
}

export default function FormField({ label, error, type, ...inputProps }) {
  const isPassword = type === "password";
  const [showPassword, setShowPassword] = useState(false);
  const resolvedType = isPassword ? (showPassword ? "text" : "password") : type;

  return (
    <div style={{ display: "block", marginBottom: 16 }}>
      <label style={{ display: "block" }}>
        <span style={styles.label}>{label}</span>
        <div style={styles.inputWrap}>
          <input
            {...inputProps}
            type={resolvedType}
            style={{
              ...styles.input,
              ...(isPassword ? { paddingRight: 40 } : {}),
              ...(error ? styles.inputError : {}),
            }}
          />
          {isPassword && (
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              title={showPassword ? "Hide password" : "Show password"}
              style={styles.eyeBtn}
            >
              {showPassword ? <EyeOffIcon /> : <EyeIcon />}
            </button>
          )}
        </div>
      </label>
      {error && <span style={styles.error}>{error}</span>}
    </div>
  );
}

const styles = {
  label: {
    display: "block",
    fontSize: 12.5,
    color: "var(--text-dim)",
    marginBottom: 6,
    letterSpacing: "0.01em",
  },
  inputWrap: {
    position: "relative",
    display: "flex",
    alignItems: "center",
  },
  input: {
    width: "100%",
    background: "var(--surface-2)",
    border: "1px solid var(--border)",
    borderRadius: "var(--radius-sm)",
    padding: "10px 12px",
    color: "var(--text)",
    fontSize: 14.5,
    fontFamily: "var(--font-body)",
    outline: "none",
    transition: "border-color 0.15s ease, box-shadow 0.15s ease",
  },
  eyeBtn: {
    position: "absolute",
    right: 6,
    top: "50%",
    transform: "translateY(-50%)",
    display: "grid",
    placeItems: "center",
    width: 30,
    height: 30,
    background: "transparent",
    border: "none",
    borderRadius: 6,
    color: "var(--text-dim)",
    cursor: "pointer",
    padding: 0,
    transition: "color 0.15s ease, background 0.15s ease",
  },
  inputError: {
    borderColor: "var(--danger)",
  },
  error: {
    display: "block",
    color: "var(--danger)",
    fontSize: 12,
    marginTop: 5,
  },
};
