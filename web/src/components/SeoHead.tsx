import { Helmet } from "react-helmet-async";

type SeoHeadProps = {
  title: string;
  description?: string;
  canonical?: string;
  noindex?: boolean;
};

export function SeoHead({ title, description, canonical, noindex }: SeoHeadProps) {
  return (
    <Helmet>
      <title>{title}</title>
      {description ? <meta name="description" content={description} /> : null}
      {canonical ? <link rel="canonical" href={canonical} /> : null}
      {noindex ? <meta name="robots" content="noindex, nofollow" /> : null}
    </Helmet>
  );
}
