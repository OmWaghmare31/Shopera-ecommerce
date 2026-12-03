/**
 * Shopera icon set, backed by Lucide React (https://lucide.dev).
 * Components keep the names used across the app, with a consistent default
 * size and stroke, so pages import from here rather than from lucide-react directly.
 */
import {
  ArrowUp,
  ClipboardList,
  FolderTree,
  IndianRupee,
  LayoutDashboard,
  Pencil,
  RefreshCw,
  TriangleAlert,
  Users,
  Warehouse,
  BadgeCheck,
  Check,
  ChevronDown as LChevronDown,
  ChevronLeft as LChevronLeft,
  ChevronRight as LChevronRight,
  CircleAlert,
  Eye,
  EyeOff,
  Headset,
  Heart,
  Info,
  LogOut,
  Mail,
  MapPin,
  Menu,
  MessageSquare,
  Minus,
  Package,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  SlidersHorizontal,
  Sparkles,
  Star,
  Tag,
  Trash2,
  TrendingUp,
  Truck,
  User,
  X,
  Zap,
} from 'lucide-react';

const wrap = (Icon) => {
  const Wrapped = ({ size = 22, strokeWidth = 1.8, ...props }) => (
    <Icon size={size} strokeWidth={strokeWidth} aria-hidden="true" {...props} />
  );
  Wrapped.displayName = `Icon(${Icon.displayName || 'Lucide'})`;
  return Wrapped;
};

export const SearchIcon = wrap(Search);
export const CartIcon = wrap(ShoppingCart);
export const BagIcon = wrap(ShoppingBag);
export const UserIcon = wrap(User);
export const BoxIcon = wrap(Package);
export const PinIcon = wrap(MapPin);
export const MenuIcon = wrap(Menu);
export const CloseIcon = wrap(X);
export const ChevronLeft = wrap(LChevronLeft);
export const ChevronRight = wrap(LChevronRight);
export const ChevronDown = wrap(LChevronDown);
export const TruckIcon = wrap(Truck);
export const ShieldIcon = wrap(ShieldCheck);
export const ReturnIcon = wrap(RotateCcw);
export const HeadsetIcon = wrap(Headset);
export const BoltIcon = wrap(Zap);
export const TrashIcon = wrap(Trash2);
export const ArrowUpIcon = wrap(ArrowUp);
export const InfoIcon = wrap(Info);
export const AlertIcon = wrap(CircleAlert);
export const FilterIcon = wrap(SlidersHorizontal);
export const LogOutIcon = wrap(LogOut);
export const MinusIcon = wrap(Minus);
export const PlusIcon = wrap(Plus);
export const CheckIcon = wrap(Check);
export const VerifiedIcon = wrap(BadgeCheck);
export const MessageIcon = wrap(MessageSquare);
export const MailIcon = wrap(Mail);
export const EyeIcon = wrap(Eye);
export const EyeOffIcon = wrap(EyeOff);
export const SparkIcon = wrap(Sparkles);
export const TagIcon = wrap(Tag);
export const TrendIcon = wrap(TrendingUp);
export const DashboardIcon = wrap(LayoutDashboard);
export const OrdersIcon = wrap(ClipboardList);
export const CategoryIcon = wrap(FolderTree);
export const RupeeIcon = wrap(IndianRupee);
export const EditIcon = wrap(Pencil);
export const RefreshIcon = wrap(RefreshCw);
export const WarningIcon = wrap(TriangleAlert);
export const UsersIcon = wrap(Users);
export const InventoryIcon = wrap(Warehouse);
export const StarLineIcon = wrap(Star);

const StarBase = wrap(Star);
export const StarIcon = ({ filled, ...p }) => <StarBase fill={filled ? 'currentColor' : 'none'} {...p} />;

const HeartBase = wrap(Heart);
export const HeartIcon = ({ filled, ...p }) => <HeartBase fill={filled ? 'currentColor' : 'none'} {...p} />;
