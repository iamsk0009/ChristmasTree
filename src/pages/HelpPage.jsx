import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ChevronDown,
  Gift,
  Heart,
  HelpCircle,
  LifeBuoy,
  Search,
  Sparkles,
  TreePine,
  Users,
  X,
} from 'lucide-react';
import InfoPageLayout from '../components/layout/InfoPageLayout';

const FAQ_CATEGORIES = [
  {
    id: 'getting-started',
    title: 'Getting Started',
    icon: TreePine,
    description: 'Create your account, start a Personal Tree, and save your progress.',
    items: [
      {
        id: 'create-account',
        question: 'How do I create an account?',
        answer:
          'Visit the Sign Up page and register with your name, email address, and a password (at least 8 characters including letters and numbers), or choose Continue with Google. If you sign up with email and password, a verification email is sent automatically—you must verify your email address before creating cloud trees, joining shared trees, or posting wishes.',
        links: [
          { label: 'Go to Sign Up', to: '/signup' },
          { label: 'Sign In', to: '/login' },
        ],
      },
      {
        id: 'create-personal-tree',
        question: 'How do I create a Personal Tree?',
        answer:
          'After signing in, open Select Tree or My Tree from the navigation bar. Choose your preferred tree style (such as Classic, Snowy, Slim, Traditional, Modern, or Luxury) and a festive theme preset (Classic Red, Golden Glow, Winter Snow, or Candy Land), then launch the 3D Studio to start decorating.',
        links: [
          { label: 'Select Tree Style', to: '/select-tree' },
          { label: 'Open 3D Studio', to: '/create' },
        ],
      },
      {
        id: 'save-tree',
        question: 'How do I save a tree?',
        answer:
          'Personal Trees automatically save your workspace locally in your browser and can also be synced to Cloud Firestore when you are signed in with a verified account. On Shared Trees, changes to tree metadata, theme, and decorations are saved to Cloud Firestore via the studio save controls.',
        links: [{ label: 'Open My Tree', to: '/create' }],
      },
    ],
  },
  {
    id: 'decorating',
    title: 'Decorating Your Tree',
    icon: Gift,
    description: 'Add, position, and remove ornaments, gifts, lights, and toppers.',
    items: [
      {
        id: 'add-ornaments',
        question: 'How do I add ornaments, gifts, lights, and toppers?',
        answer:
          'Inside the 3D Studio, use the Decorate panel to pick an ornament style and place it on the tree, or open the Gifts, Lights, and Topper panels to add presents under the tree, enable fairy lights, or place a tree topper.',
        links: [{ label: 'Open 3D Studio', to: '/create' }],
      },
      {
        id: 'move-position-decorations',
        question: 'How do I move and position decorations?',
        answer:
          'Click any ornament you placed on the 3D tree (or select it in the studio) to open the ornament inspector in the Decorate panel. From there, you can nudge its X, Y, and Z coordinates, adjust rotation and scale, and customize colors where supported.',
      },
      {
        id: 'remove-decorations',
        question: 'How do I remove decorations?',
        answer:
          'Select the decoration you placed and use the remove or delete action in the ornament inspector. On Shared Trees, you can edit or remove your own decorations freely until you press Finish Decoration, which locks your contribution.',
      },
      {
        id: 'decoration-restrictions',
        question: 'Are there decoration quantity or type restrictions?',
        answer:
          'Yes. Across both Personal and Shared Trees, each individual ornament catalog item has a limit of 5 per tree, each individual gift catalog item has a limit of 5 per tree, and each tree supports 1 complete lighting setup and 1 topper. In addition, participants can only have one decoration type active at a time—remove all of your current decorations of one type before choosing another.',
      },
    ],
  },
  {
    id: 'shared-trees',
    title: 'Shared Trees',
    icon: Users,
    description: 'Collaborate with friends and family on a shared 3D Christmas tree.',
    items: [
      {
        id: 'create-shared-tree',
        question: 'How do I create a Shared Tree?',
        answer:
          'Open My Shared Trees from the navigation bar and create a new Shared Tree with a group name, tree style, and theme. Shared Trees are private (invite-only) by default unless you explicitly choose to publish them to Public.',
        links: [
          { label: 'My Shared Trees', to: '/my-trees' },
          { label: 'Explore Public Trees', to: '/explore' },
        ],
      },
      {
        id: 'invite-friends',
        question: 'How do I invite friends to my Shared Tree?',
        answer:
          'From My Shared Trees or the Preview & Share panel, you can copy your tree’s share link (/join/...) or send an email invitation to a friend’s email address. Friends must sign in with a verified account (and matching email for direct email invites) to accept and join.',
        links: [{ label: 'Manage Shared Trees', to: '/my-trees' }],
      },
      {
        id: 'shared-contributions',
        question: 'How do participants contribute decorations?',
        answer:
          'Accepted group members can open the Shared Tree, place and adjust their decorations within the tree-wide catalog limits, and press Finish Decoration when ready. Pressing Finish Decoration marks their contribution as completed and locks further decoration edits on that tree.',
      },
      {
        id: 'manage-shared-contributions',
        question: 'How can owners manage shared contributions and members?',
        answer:
          'Tree owners can view group members, revoke pending invitations, remove non-owner members, switch tree visibility between Private and Public, or delete the Shared Tree from My Shared Trees. Non-owner members can leave a Shared Tree at any time.',
        links: [{ label: 'Go to My Shared Trees', to: '/my-trees' }],
      },
    ],
  },
  {
    id: 'wishes-memories',
    title: 'Wishes & Memories',
    icon: Heart,
    description: 'Leave sealed holiday wishes that unlock on Christmas Day.',
    items: [
      {
        id: 'add-wish',
        question: 'How do I add a personal wish?',
        answer:
          'Open a Shared Tree you belong to with a verified account, go to the Wishes panel, choose an ornament style for your wish, optionally toggle anonymous sender display, and write a message between 3 and 500 characters. You can also revisit your wishes in Memories & Wishes.',
        links: [{ label: 'View Memories & Wishes', to: '/memories' }],
      },
      {
        id: 'who-sees-wishes',
        question: 'Who can see shared wishes?',
        answer:
          'Wishes are never public—even if a Shared Tree is published to the Explore page. Only accepted members (and the owner) of that tree can access wishes, and before the unlock date only the original sender can read their own wish.',
      },
      {
        id: 'when-messages-available',
        question: 'When do sealed wish messages become available?',
        answer:
          'All sealed Christmas wishes unlock at 00:00 UTC on December 25. A wish created after that year’s reveal is scheduled for the next December 25. Before its reveal instant, Firestore security rules prevent other group members from reading the sealed message.',
      },
    ],
  },
  {
    id: 'account-troubleshooting',
    title: 'Account & Troubleshooting',
    icon: LifeBuoy,
    description: 'Sign-in assistance, password resets, and resolving studio issues.',
    items: [
      {
        id: 'login-registration-help',
        question: 'I am having trouble logging in or registering.',
        answer:
          'Double-check that your email address is typed correctly and your password is at least 8 characters with letters and numbers. If you registered with email and password, check your inbox (and spam folder) for the Firebase verification email, as cloud tree and wish features require a verified email address.',
        links: [
          { label: 'Sign In', to: '/login' },
          { label: 'Create Account', to: '/signup' },
        ],
      },
      {
        id: 'password-reset',
        question: 'How do I reset my password?',
        answer:
          'Go to the Forgot Password page, enter your account email address, and follow the password reset link sent to your inbox. If you signed up using Google Sign-In, manage your password directly through your Google account.',
        links: [{ label: 'Forgot Password', to: '/forgot-password' }],
      },
      {
        id: 'loading-connectivity',
        question: 'What should I do if the 3D tree or cloud data fails to load?',
        answer:
          'Verify that you have a stable internet connection (Firebase Authentication and Cloud Firestore require network access for cloud sync), ensure your browser supports WebGL for 3D rendering, and check that browser storage/cookies are enabled so your session persists. If the issue continues, reach out via our Contact page.',
        links: [{ label: 'Contact Support', to: '/contact' }],
      },
    ],
  },
];

export default function HelpPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [openIds, setOpenIds] = useState(() => new Set(['create-account']));

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredCategories = useMemo(() => {
    return FAQ_CATEGORIES.filter(
      (cat) => selectedCategory === 'all' || cat.id === selectedCategory
    )
      .map((cat) => {
        if (!normalizedQuery) return cat;
        const matchingItems = cat.items.filter(
          (item) =>
            item.question.toLowerCase().includes(normalizedQuery) ||
            item.answer.toLowerCase().includes(normalizedQuery) ||
            cat.title.toLowerCase().includes(normalizedQuery)
        );
        return { ...cat, items: matchingItems };
      })
      .filter((cat) => cat.items.length > 0);
  }, [normalizedQuery, selectedCategory]);

  const totalMatches = useMemo(
    () => filteredCategories.reduce((sum, cat) => sum + cat.items.length, 0),
    [filteredCategories]
  );

  const toggleItem = (id) => {
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  return (
    <InfoPageLayout
      title="How Can We Help?"
      seoTitle="Help Center — Christmas Tree Creator"
      description="Find answers about creating Personal Trees, decorating in 3D, collaborating on Shared Trees, sealing Christmas wishes, and managing your account."
      eyebrow="Help Center"
      eyebrowIcon={HelpCircle}
      subtitle="Welcome to the Christmas Tree Creator Help Center. Search our guides or browse by topic to get the most out of your 3D trees, shared celebrations, and sealed Christmas wishes."
    >
      {/* Search & Category Filter */}
      <section
        aria-label="Search Help Center"
        className="rounded-3xl border border-[#D6AD43]/20 bg-[#071C16]/90 p-5 sm:p-6"
      >
        <div className="relative">
          <label htmlFor="help-faq-search" className="sr-only">
            Search frequently asked questions
          </label>
          <Search
            className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#D6AD43]/80"
            aria-hidden="true"
          />
          <input
            id="help-faq-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search questions about ornaments, shared trees, wishes, or accounts..."
            className="w-full rounded-2xl border border-[#D6AD43]/25 bg-[#04110D]/90 py-3 pl-11 pr-10 text-base text-[#F7F3E9] placeholder-[#F7F3E9]/45 outline-none transition-colors focus:border-[#D6AD43] sm:text-sm"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-[#F7F3E9]/60 transition-colors hover:bg-[#0B291F] hover:text-[#F7F3E9]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Category Pills */}
        <div
          role="group"
          aria-label="Filter by category"
          className="mt-4 flex flex-wrap items-center gap-2"
        >
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
              selectedCategory === 'all'
                ? 'border border-[#D6AD43] bg-[#D6AD43]/15 text-[#D6AD43]'
                : 'border border-[#F7F3E9]/12 bg-[#04110D]/70 text-[#F7F3E9]/70 hover:border-[#D6AD43]/40 hover:text-[#F7F3E9]'
            }`}
          >
            All Topics
          </button>
          {FAQ_CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'border border-[#D6AD43] bg-[#D6AD43]/15 text-[#D6AD43]'
                    : 'border border-[#F7F3E9]/12 bg-[#04110D]/70 text-[#F7F3E9]/70 hover:border-[#D6AD43]/40 hover:text-[#F7F3E9]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {cat.title}
              </button>
            );
          })}
        </div>

        {normalizedQuery && (
          <p className="mt-3 text-xs text-[#F7F3E9]/60" role="status">
            Showing {totalMatches} {totalMatches === 1 ? 'result' : 'results'} for &ldquo;
            {searchQuery.trim()}&rdquo;
          </p>
        )}
      </section>

      {/* FAQ Categories */}
      {filteredCategories.length === 0 ? (
        <section className="rounded-3xl border border-[#D6AD43]/20 bg-[#071C16]/85 p-8 text-center">
          <Sparkles className="mx-auto h-7 w-7 text-[#D6AD43]/80" aria-hidden="true" />
          <h2 className="mt-3 font-editorial text-2xl font-semibold text-[#F7F3E9]">
            No matching answers found
          </h2>
          <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-[#F7F3E9]/70 sm:text-sm">
            Try a different keyword or browse all categories. If you still need help, our team is happy to assist.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('all');
              }}
              className="rounded-full border border-[#D6AD43]/45 bg-[#D6AD43]/15 px-4 py-2 text-xs font-semibold text-[#D6AD43] transition-colors hover:bg-[#D6AD43]/25"
            >
              Reset Filters
            </button>
            <Link
              to="/contact"
              className="rounded-full border border-[#F7F3E9]/15 bg-[#0B291F] px-4 py-2 text-xs font-medium text-[#F7F3E9] transition-colors hover:border-[#D6AD43]/40 hover:text-[#D6AD43]"
            >
              Contact Us
            </Link>
          </div>
        </section>
      ) : (
        <div className="space-y-6">
          {filteredCategories.map((category) => {
            const CategoryIcon = category.icon;
            return (
              <section
                key={category.id}
                id={category.id}
                aria-labelledby={`${category.id}-heading`}
                className="rounded-3xl border border-[#D6AD43]/20 bg-[#071C16]/85 p-5 sm:p-7"
              >
                <div className="flex items-start gap-3 border-b border-[#D6AD43]/15 pb-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[#D6AD43]/30 bg-[#0B291F]">
                    <CategoryIcon className="h-5 w-5 text-[#D6AD43]" aria-hidden="true" />
                  </div>
                  <div>
                    <h2
                      id={`${category.id}-heading`}
                      className="font-editorial text-2xl font-semibold text-[#F7F3E9]"
                    >
                      {category.title}
                    </h2>
                    <p className="mt-0.5 text-xs text-[#F7F3E9]/65 sm:text-sm">
                      {category.description}
                    </p>
                  </div>
                </div>

                <div className="mt-4 divide-y divide-[#F7F3E9]/10">
                  {category.items.map((item) => {
                    const isOpen = Boolean(normalizedQuery) || openIds.has(item.id);
                    const buttonId = `faq-btn-${item.id}`;
                    const panelId = `faq-panel-${item.id}`;
                    return (
                      <div key={item.id} className="py-3 first:pt-1 last:pb-1">
                        <h3>
                          <button
                            id={buttonId}
                            type="button"
                            aria-expanded={isOpen}
                            aria-controls={panelId}
                            onClick={() => toggleItem(item.id)}
                            className="flex w-full items-center justify-between gap-4 rounded-xl px-2 py-2 text-left text-sm font-medium text-[#F7F3E9] transition-colors hover:text-[#D6AD43] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6AD43]/60 sm:text-base"
                          >
                            <span>{item.question}</span>
                            <ChevronDown
                              className={`h-4 w-4 shrink-0 text-[#D6AD43] transition-transform duration-200 ${
                                isOpen ? 'rotate-180' : ''
                              }`}
                              aria-hidden="true"
                            />
                          </button>
                        </h3>
                        {isOpen && (
                          <div
                            id={panelId}
                            role="region"
                            aria-labelledby={buttonId}
                            className="mt-1.5 rounded-2xl border border-[#D6AD43]/12 bg-[#04110D]/70 px-4 py-3.5 text-xs leading-relaxed text-[#F7F3E9]/80 sm:text-sm"
                          >
                            <p>{item.answer}</p>
                            {Array.isArray(item.links) && item.links.length > 0 && (
                              <div className="mt-3 flex flex-wrap gap-2">
                                {item.links.map((linkItem) => (
                                  <Link
                                    key={linkItem.to}
                                    to={linkItem.to}
                                    className="inline-flex items-center gap-1 rounded-full border border-[#D6AD43]/30 bg-[#0B291F] px-3 py-1 text-xs font-medium text-[#D6AD43] transition-colors hover:border-[#D6AD43] hover:bg-[#D6AD43]/15"
                                  >
                                    <span>{linkItem.label}</span>
                                    <ArrowRight className="h-3 w-3" aria-hidden="true" />
                                  </Link>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Still Need Help CTA */}
      <section className="rounded-3xl border border-[#D6AD43]/25 bg-gradient-to-r from-[#0B291F]/90 via-[#071C16]/95 to-[#0B291F]/90 p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-editorial text-2xl font-semibold text-[#F7F3E9]">
              Still need a hand?
            </h2>
            <p className="mt-1 text-xs text-[#F7F3E9]/70 sm:text-sm">
              If your question isn&rsquo;t covered here, reach out to our team directly.
            </p>
          </div>
          <Link
            to="/contact"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full border border-[#D6AD43]/50 bg-[#D6AD43]/15 px-5 py-2.5 text-xs font-semibold text-[#D6AD43] transition-colors hover:bg-[#D6AD43]/25"
          >
            <span>Contact Support</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </InfoPageLayout>
  );
}
