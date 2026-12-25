import { AlumniYears, Legacy } from '@/components/archive/sections';
import { PageFrame } from '@/components/page/PageFrame';
import { CHAPTER } from '@/content/chapter';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata('/alumni', 'Alumni & office bearers', CHAPTER.legacy.text);

export default function AlumniPage() {
  return (
    <PageFrame at="/alumni" label="The network" title="Alumni & office bearers">
      <AlumniYears />
      <div className="page-gap"><Legacy /></div>
    </PageFrame>
  );
}
