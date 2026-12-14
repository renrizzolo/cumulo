import { registerIcons } from '@cumulo/core/icons';
import { CheckIcon, MinusIcon } from '@heroicons/react/20/solid';
import {
  CheckCircleIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  ComputerDesktopIcon,
  ExclamationCircleIcon,
  ExclamationTriangleIcon,
  InformationCircleIcon,
  MoonIcon,
  SunIcon,
  UserIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';

registerIcons({
  check: CheckIcon,
  indeterminate: MinusIcon,
  chevronDown: ChevronDownIcon,
  chevronRight: ChevronRightIcon,
  close: XMarkIcon,
  info: InformationCircleIcon,
  success: CheckCircleIcon,
  warning: ExclamationTriangleIcon,
  error: ExclamationCircleIcon,
  sun: SunIcon,
  moon: MoonIcon,
  system: ComputerDesktopIcon,
  user: UserIcon,
});
