type Props = {
  className?: string;
};

export function Brand({ className = "" }: Props) {
  return (
    <span className={`brand ${className}`.trim()}>
      <img
        className="brand-logo"
        src="/vue-logo.svg"
        alt="Vue"
        width={78}
        height={35}
      />
      <span className="brand-suffix">Track</span>
    </span>
  );
}
