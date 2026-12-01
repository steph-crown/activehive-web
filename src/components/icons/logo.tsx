import { Link } from "react-router-dom";
import LogoIcon from "@/assets/logo.svg?react";
import { HOME_URL } from "@/lib/urls";
import { cn } from "@/lib/utils";

export function Logo({
  path = HOME_URL,
  className: extraClassName,
}: {
  path?: string;
  className?: string;
}) {
  const className = cn(
    "flex items-center gap-2 font-medium text-white font-bebas tracking-wider text-lg",
    extraClassName,
  );

  if (path.startsWith("http")) {
    return (
      <a href={path} className={className}>
        <LogoIcon />
        <p>ACTIVEHIVE</p>
      </a>
    );
  }

  return (
    <Link to={path} className={className}>
      <LogoIcon />
      <p>ACTIVEHIVE</p>
    </Link>
  );
}
