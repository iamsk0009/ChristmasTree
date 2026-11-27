import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import LandingNavbar from '../components/landing/LandingNavbar';
import HeroSection from '../components/landing/HeroSection';
import HowItWorks from '../components/landing/HowItWorks';
import FriendsGroupLeaderboard from '../components/landing/leaderboard/FriendsGroupLeaderboard';
import SocialExperience from '../components/landing/SocialExperience';
import TreeGallery from '../components/landing/TreeGallery';
import FinalCTA from '../components/landing/FinalCTA';
import LandingFooter from '../components/landing/LandingFooter';

gsap.registerPlugin(ScrollTrigger);

export default function LandingPage() {
  const pageRef = useRef(null);

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    if (prefersReducedMotion) return undefined;

    const ctx = gsap.context(() => {
      gsap.from('.hero-animate', {
        y: 24,
        opacity: 0,
        duration: 0.85,
        stagger: 0.14,
        ease: 'power3.out',
      });

      gsap.utils.toArray('.reveal-section').forEach((el) => {
        gsap.from(el, {
          y: 22,
          opacity: 0,
          duration: 0.7,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: el,
            start: 'top 86%',
            once: true,
          },
        });
      });

      gsap.utils.toArray('.reveal-card').forEach((el, idx) => {
        gsap.from(el, {
          y: 20,
          opacity: 0,
          duration: 0.65,
          delay: (idx % 4) * 0.08,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: el,
            start: 'top 88%',
            once: true,
          },
        });
      });
    }, pageRef);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={pageRef} className="min-h-screen w-full bg-[#061812] text-[#F7F3E9]">
      <LandingNavbar />
      <main>
        <HeroSection />
        <HowItWorks />
        <FriendsGroupLeaderboard />
        <SocialExperience />
        <TreeGallery />
        <FinalCTA />
      </main>
      <LandingFooter />
    </div>
  );
}
