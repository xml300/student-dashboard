import React from "react";

interface CardProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}

const Card: React.FC<CardProps> = ({ children, className = "", onClick }) => {
  return (
    <div
      className={`bg-card-background border border-border-color rounded-xl shadow-[0_1px_2px_rgba(16,24,40,0.04)] p-5 ${className}`}
      onClick={onClick}
    >
      {children}
    </div>
  );
};

export default Card;
