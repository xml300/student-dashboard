import React from "react";
import {
  Link as RouterLink,
  type LinkProps as RouterLinkProps,
} from "react-router-dom";

export interface AppLinkProps extends Omit<RouterLinkProps, "to"> {
  href: string;
}

export function Link({ href, ...rest }: AppLinkProps) {
  return <RouterLink to={href} {...rest} />;
}

export default Link;
