import CompanyInformation from './CompanyInformation';
import DeviceAuthorizations from './devices/DeviceAuthorizations';
import MultiFactorAuthentication from './mfa/MultiFactorAuthentication';
import MySessions from './sessions/MySessions';
import NotificationsSetting from './NotificationsSetting';
import PersonalInformation from './PersonalInformation';
import ResetPassword from './password/ResetPassword';
import SalesPointPinSetting from '../../../common/SalesPointPinSetting';
import SubscriptionTab from '../../subscription/SubscriptionPage';

// The tabs this user may see: an item with `visibleTo(user)` shows only when it returns true.
export const visibleProfileItems = (items, user) =>
  items
    .filter((item) => !item.visibleTo || item.visibleTo(user))
    .map((item) =>
      item.subMenus
        ? { ...item, subMenus: visibleProfileItems(item.subMenus, user) }
        : item
    );

export const PROFILE_MENU_ITEMS = [
  {
    name: 'personal-information',
    label: 'Personal Information',
    keywords: ['name', 'email', 'phone', 'profile picture', 'photo', 'avatar'],
    content: <PersonalInformation />,
  },
  {
    name: 'company-information',
    label: 'Company Information',
    keywords: [
      'company',
      'business name',
      'business email',
      'address',
      'company phone',
      'business type',
      'employees',
    ],
    content: <CompanyInformation />,
  },
  {
    name: 'subscription',
    label: 'Subscription',
    keywords: [
      'plan',
      'billing',
      'payment',
      'upgrade',
      'renew',
      'cancel',
      'refund',
      'paystack',
      'deactivate account',
      'reactivate',
      'data request',
    ],
    // the super admin and admins with Subscription_Management (the server's access.manage)
    visibleTo: (user) => Boolean(user?.plan?.access?.manage),
    content: <SubscriptionTab />,
  },
  {
    name: 'security',
    label: 'Security',
    subMenus: [
      {
        name: 'authentication',
        label: 'Multifactor Authentication',
        keywords: [
          'mfa',
          '2fa',
          'two factor',
          'otp',
          'verification code',
          'security questions',
        ],
        content: <MultiFactorAuthentication />,
      },
      {
        name: 'sales-point-pin',
        label: 'Sales Point PIN',
        keywords: ['pin', 'sales point', 'till', 'staff login'],
        content: <SalesPointPinSetting />,
      },
      {
        name: 'reset-password',
        label: 'Reset Password',
        keywords: ['change password', 'new password'],
        content: <ResetPassword />,
      },

      {
        name: 'device-authorizations',
        label: 'Device Authorization',
        keywords: ['trusted devices', 'authorized devices', 'revoke device'],
        content: <DeviceAuthorizations />,
      },

      {
        name: 'sessions',
        label: 'My sessions',
        keywords: [
          'logged in devices',
          'sign out',
          'log out',
          'active sessions',
        ],
        content: <MySessions />,
      },
    ],
  },

  /*{
    name: 'notifications',
    label: 'Notifications',
    content: <NotificationsSetting />,
   },*/
];
