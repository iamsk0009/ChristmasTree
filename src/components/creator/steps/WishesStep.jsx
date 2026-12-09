import WishesPanel from '../../ui/panels/WishesPanel';

export default function WishesStep({ sharedTree = null, onOpenShare = null }) {
  return (
    <div className="w-full">
      <WishesPanel
        presentation="creator"
        sharedTree={sharedTree}
        onOpenShare={onOpenShare}
      />
    </div>
  );
}
