import { ArrowRight, BookOpen, Compass, MapPinPlus, ShieldCheck, UserCheck } from 'lucide-react';
import type { Destination } from '../types';
import type { RoleCategory, UserAccount } from '../types/rbac';
import { HERO_IMAGE } from '../data/destinations';
import { ROLE_CATEGORIES } from '../data/rbacSeed';
import { DestinationMedia } from './DestinationMedia';
import { isAuthorizedAdmin } from '../utils/permissions';

interface HomeViewProps {
  destinations: Destination[];
  currentUser: UserAccount | null;
  onSelectCategory: (category: RoleCategory) => void;
  onExploreAsGuest: () => void;
  onOpenAuth: (mode: 'login' | 'signup', targetRole?: RoleCategory) => void;
  onSelectDestination: (id: string) => void;
}

const CATEGORY_ICONS: Record<RoleCategory, typeof BookOpen> = {
  student: BookOpen,
  traveller: Compass,
  contributor: MapPinPlus,
  reviewer: UserCheck,
  admin: ShieldCheck,
};

export function HomeView({
  destinations,
  currentUser,
  onSelectCategory,
  onExploreAsGuest,
  onOpenAuth,
  onSelectDestination,
}: HomeViewProps) {
  const featured = destinations.filter((d) => Boolean(d.image)).slice(1, 5);

  return (
    <div className="w-full">
      {/* Unified First-Entry Hero */}
      <section className="mx-auto max-w-6xl px-6 pt-10 pb-14 sm:px-8 lg:pt-14 lg:pb-16">
        <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12">
          <div className="flex flex-col justify-between lg:col-span-6">
            <div>
              <p className="text-xs uppercase tracking-[0.14em] text-[#57534E]">
                Community Heritage Atlas · Responsible Tourism
              </p>
              <h1 className="mt-4 font-serif text-4xl font-medium leading-[1.08] tracking-tight text-[#1C1917] sm:text-5xl lg:text-[3.4rem]">
                Discover India’s lesser-known heritage, together.
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-[#57534E]">
                Bharat Yathra brings learners, travellers, field contributors, verifiers, and
                tourism stewards into one platform—pairing verified local knowledge with cultural
                learning and responsible travel guidance.
              </p>
            </div>

            <div className="mt-8 space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onExploreAsGuest}
                  className="inline-flex items-center gap-2 rounded-md bg-[#1E3A5F] px-5 py-2.5 text-sm font-medium text-[#FAF8F4] transition-colors hover:bg-[#152B47] whitespace-nowrap shrink-0"
                >
                  Explore Without Account
                  <ArrowRight className="h-4 w-4" />
                </button>
                {!currentUser ? (
                  <>
                    <button
                      type="button"
                      onClick={() => onOpenAuth('signup')}
                      className="rounded-md border border-[#D6CEBE] bg-white px-4 py-2.5 text-sm font-medium text-[#1C1917] transition-colors hover:bg-[#F2EFE9] whitespace-nowrap shrink-0"
                    >
                      Create Account
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenAuth('login')}
                      className="px-2 py-2 text-sm font-medium text-[#57534E] transition-colors hover:text-[#1E3A5F] whitespace-nowrap shrink-0"
                    >
                      Sign In
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      onSelectCategory(
                        isAuthorizedAdmin(currentUser)
                          ? 'admin'
                          : currentUser.roles.contributor
                            ? 'contributor'
                            : currentUser.roles.reviewer !== 'none'
                              ? 'reviewer'
                              : currentUser.roles.student !== 'none'
                                ? 'student'
                                : 'traveller',
                      )
                    }
                    className="rounded-md border border-[#D6CEBE] bg-white px-4 py-2.5 text-sm font-medium text-[#1C1917] transition-colors hover:bg-[#F2EFE9] whitespace-nowrap shrink-0"
                  >
                    Open My Dashboard ({currentUser.name.split(' ')[0]})
                  </button>
                )}
              </div>
              <p className="text-xs text-[#78716C]">
                One account unlocks multiple roles. Browse destinations, maps, safety guides, and
                quizzes freely at any time.
              </p>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[290px] overflow-hidden rounded-lg bg-[#ECE7DD]">
              <img
                src={HERO_IMAGE}
                alt="AI-generated illustration inspired by Gandikota sandstone gorge along the Pennar River (not an actual photograph)"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
              <span className="pointer-events-none absolute left-3 top-3 rounded bg-[#1C1917]/75 px-2 py-0.5 text-[10px] font-medium tracking-wide text-[#FAF8F4]">
                AI illustration
              </span>
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent p-5">
                <p className="font-serif text-sm italic text-[#FAF8F4]">
                  AI-generated illustration inspired by Gandikota Gorge &amp; Fort, Andhra Pradesh
                  (not an actual photograph) — field safety data not yet verified
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Five Distinct User Category Entry Cards */}
      <section className="border-y border-[#E6E0D5] bg-[#F2EFE9]/55 py-14 lg:py-16">
        <div className="mx-auto max-w-6xl px-6 sm:px-8">
          <div className="max-w-2xl">
            <p className="text-xs uppercase tracking-[0.14em] text-[#57534E]">
              Choose Your Entry Path
            </p>
            <h2 className="mt-2 font-serif text-3xl font-medium tracking-tight text-[#1C1917] sm:text-4xl">
              Built for every steward of India’s heritage.
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
              Each category opens a dedicated workspace with tailored permissions. You can start
              with one role and unlock additional access later from the same account.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {ROLE_CATEGORIES.map((category, index) => {
              const Icon = CATEGORY_ICONS[category.id];
              const isAdmin = category.id === 'admin';
              return (
                <article
                  key={category.id}
                  className={`flex flex-col justify-between rounded-lg border p-6 transition-colors ${
                    isAdmin
                      ? 'border-[#D6CEBE] bg-[#ECE7DD]/70'
                      : 'border-[#E6E0D5] bg-[#FAF8F4] hover:border-[#B8AE9E]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between text-xs text-[#57534E]">
                      <span className="font-mono tabular-nums">0{index + 1}</span>
                      <Icon className="h-4 w-4 text-[#1E3A5F]" aria-hidden="true" />
                    </div>
                    <h3 className="mt-4 font-serif text-2xl font-medium text-[#1C1917]">
                      {category.title}
                    </h3>
                    <p className="mt-1 text-xs font-medium text-[#1B4D3E]">{category.levels}</p>
                    <p className="mt-3 text-sm leading-relaxed text-[#57534E]">
                      {category.summary}
                    </p>
                  </div>

                  <div className="mt-6 border-t border-[#E6E0D5] pt-4">
                    <p className="text-xs text-[#78716C]">{category.requirementHint}</p>
                    <button
                      type="button"
                      onClick={() => onSelectCategory(category.id)}
                      className={`mt-4 inline-flex w-full items-center justify-between rounded-md px-4 py-2.5 text-sm font-medium transition-colors ${
                        isAdmin
                          ? 'border border-[#B8AE9E] bg-transparent text-[#1C1917] hover:bg-[#FAF8F4]'
                          : 'bg-[#1E3A5F] text-[#FAF8F4] hover:bg-[#152B47]'
                      }`}
                    >
                      <span>{category.ctaLabel}</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </article>
              );
            })}

            {/* Sixth editorial balance block: Single-account principle */}
            <article className="flex flex-col justify-between rounded-lg border border-dashed border-[#C7BEB0] bg-transparent p-6">
              <div>
                <p className="text-xs uppercase tracking-[0.12em] text-[#57534E]">
                  Single Account Model
                </p>
                <h3 className="mt-4 font-serif text-2xl font-medium text-[#1C1917]">
                  One account, multiple roles.
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-[#57534E]">
                  Never register twice. Verify your email, phone, or institutional details once—we
                  reuse completed verifications whenever you unlock another role.
                </p>
                <ul className="mt-4 space-y-2 text-xs text-[#292524]">
                  <li>• Student → also explore as a Traveller</li>
                  <li>• Traveller → upgrade to Destination Contributor</li>
                  <li>• Contributor → participate as a Verified Reviewer</li>
                </ul>
              </div>

              <div className="mt-6 border-t border-[#E6E0D5] pt-4">
                <p className="text-xs text-[#78716C]">
                  Prototype note: Identity & UIDAI Aadhaar Face Auth flows are simulated in this
                  frontend preview.
                </p>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* Curated Visual Preview Strip */}
      <section className="mx-auto max-w-6xl px-6 py-14 sm:px-8 lg:py-16">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.14em] text-[#57534E]">Preview the Archive</p>
            <h2 className="mt-2 font-serif text-3xl font-medium tracking-tight text-[#1C1917]">
              Featured destinations across India
            </h2>
          </div>
          <button
            type="button"
            onClick={onExploreAsGuest}
            className="inline-flex items-center gap-1.5 border-b border-[#1C1917]/40 pb-1 text-sm font-medium text-[#1C1917] transition-colors hover:border-[#1E3A5F] hover:text-[#1E3A5F] whitespace-nowrap shrink-0"
          >
            View all {destinations.length} sites
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {featured.map((dest) => (
            <article
              key={dest.id}
              role="button"
              tabIndex={0}
              aria-label={`Open dossier for ${dest.name}, ${dest.state}`}
              onClick={() => onSelectDestination(dest.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectDestination(dest.id);
                }
              }}
              className="group cursor-pointer rounded-lg"
            >
              <DestinationMedia destination={dest} className="rounded-lg" />
              <p className="mt-3 text-xs text-[#57534E]">
                {dest.state} · {dest.region}
              </p>
              <h3 className="mt-1 font-serif text-lg font-medium text-[#1C1917] group-hover:text-[#1E3A5F]">
                {dest.name}
              </h3>
              <p className="mt-1 font-mono text-xs text-[#78716C] tabular-nums">
                {dest.safety.safetyVerified && dest.safety.overall !== null
                  ? `Safety ${dest.safety.overall}/100`
                  : 'Safety: Not yet verified'}
                {dest.isSampleData ? ' · Sample' : ` · ${dest.verifications} endorsed`}
              </p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
