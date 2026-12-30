import React from "react";

interface HopeCareCrossIconProps {
  className?: string;
}

export function HopeCareCrossIcon({
  className = "w-6 h-6",
}: HopeCareCrossIconProps) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M16 4.5C14.1 4.5 12.6 6 12.6 7.9V11.2H9.3C7.4 11.2 5.9 12.7 5.9 14.6V17.4C5.9 19.3 7.4 20.8 9.3 20.8H12.6V24.1C12.6 26 14.1 27.5 16 27.5C17.9 27.5 19.4 26 19.4 24.1V20.8H22.7C24.6 20.8 26.1 19.3 26.1 17.4V14.6C26.1 12.7 24.6 11.2 22.7 11.2H19.4V7.9C19.4 6 17.9 4.5 16 4.5Z"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      <path
        d="M16 12.2C14.8 10.9 12.8 11.1 12.2 12.6C11.6 14.1 12.7 15.8 16 18.4C19.3 15.8 20.4 14.1 19.8 12.6C19.2 11.1 17.2 10.9 16 12.2Z"
        fill="currentColor"
        fillOpacity="0.22"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}
