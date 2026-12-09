import React, { use } from 'react';
import Image from 'next/image';
import ChatIcon from './commons/ChatIcon';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useCompanyData } from '@/contexts/companyDataContext';
import { useInternetStatus } from '@/contexts/internetStatusContext';
import Spinner from '../account/common/Spinner';

// from public/sw.js's APP_CACHE_VERSION (next.config.mjs)
const APP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION;

const Welcome = () => {
  const router = useRouter();
  const isMountedRef = React.useRef(false);
  const { companyData } = useCompanyData();
  const { internetStatus } = useInternetStatus();
  const [isMounted, setIsMounted] = useState(false);

  // wait for company data and component to load before checking authorization
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (isMountedRef.current && companyData?.isLoaded) {
      if (!companyData?.authorizationToken) {
        router.push('/pages/auth/login');
        return;
      }

      if (internetStatus === 'offline') {
        return;
      }

      // Check if the company data is available
      const authorize = async () => {
        try {
          const requestBody = {
            companyId: companyData.id,
            authorizationToken: companyData.authorizationToken,
          };

          // Send the company id and the authorization token to the server to check if the device is authorized
          const response = await fetch(
            `${process.env.NEXT_PUBLIC_API_URL}/auth/is-device-authorized`,
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify(requestBody),
            }
          );

          const data = await response.json();
          if (!companyData.authorizationToken || !data.isAuthorized) {
            router.push('/pages/auth/login');
          }

          setIsMounted(true); //if the device is authorized, allow mounting the component
        } catch (error) {
          console.error(error, 'Error checking device authorization');

          if (companyData?.authorizationToken) {
            setIsMounted(true);
            return;
          }

          router.push('/pages/auth/login');
        }
      };

      authorize();
    }
  }, [router, companyData, internetStatus]);

  const divStyle = {
    backgroundImage: `url('/images/welcome.png')`,
    backgroundPosition: 'center',
    backgroundSize: 'cover',
    backgroundRepeat: 'no-repeat',
  };

  const canRenderOffline =
    internetStatus === 'offline' && !!companyData?.authorizationToken;

  // Check if the component is mounted before rendering
  if ((!isMounted && !canRenderOffline) || !companyData?.isLoaded) {
    return <Spinner />;
  }

  return (
    <div
      style={divStyle}
      className="relative w-full min-h-dvh lg:h-dvh flex flex-col justify-end gap-6 p-4 pb-16 sm:p-8 lg:block lg:p-0 overflow-x-hidden"
    >
      <div className="lg:absolute lg:bottom-28 lg:left-28 w-full lg:w-[37%] text-white text-2xl sm:text-3xl lg:text-[40px] leading-tight font-serif order-1">
        <div className="relative bg-brand-blue w-full h-full px-3 py-8 lg:px-6 lg:py-12 opacity-[80%] rounded-3xl">
          {/* Black overlay */}
          <div className="absolute inset-0 bg-black opacity-[70%] z-10 rounded-3xl"></div>

          {/* Content wrapper */}
          <div className="relative z-20 px-5">
            <div className="flex flex-row items-center gap-2">
              <Image
                src="/assets/logo_white.png"
                alt="logo"
                width={331}
                height={322}
                style={{ width: 50, height: 'auto' }}
              />
              <p className="text-xl font-bold">SmartCo.</p>
            </div>
            <p className="opacity-100 text-brand-green font-bold">Welcome!</p>
            <p className="font-bold">Get a smart view</p>
            <p className="font-bold">of your business</p>
            <p className="text-sm mt-5 font-thin">
              From deep dives into performance metrics to effortless trend
              tracking, we empower you to make data-driven decisions with total
              confidence. Trust in a system that protects your sensitive
              information while providing the ultimate visibility into every
              aspect of your business operations. Take flight with sharper
              insights!
            </p>
          </div>
        </div>
      </div>
      <div className="flex flex-col justify-center lg:absolute lg:bottom-10 text-left lg:left-28 lg:w-80 text-white text-[12px] order-3">
        <p>
          For support or enquiry, please reach out to us through our email{' '}
          <strong>{process.env.NEXT_PUBLIC_SUPPORT_EMAIL}</strong>
          <span className=""> or chat with us through our live chat </span>
        </p>
        <p>
          All rights reserved BD-Desk Limited &copy; {new Date().getFullYear()}
        </p>
      </div>
      <div className="lg:absolute lg:top-0 lg:h-full justify-center lg:right-28 flex flex-col gap-3 w-full sm:w-72 lg:w-56 sm:self-center order-2">
        <p className="text-text-white text-center">Continue to</p>
        <Link href="/pages/auth/login">
          <button className="bg-white px-3 py-3 lg:py-1 w-full rounded-md text-[16px] text-brand-blue font-bold hover:bg-brand-blue hover:text-white">
            Admin/Manager Login
          </button>
        </Link>
        <Link href="/pages/auth/login/sales-point">
          <button className="bg-white px-3 py-3 lg:py-1 w-full rounded-md text-[16px] text-brand-blue font-bold hover:bg-brand-blue hover:text-white">
            Staff Login
          </button>
        </Link>
      </div>
      {APP_VERSION && (
        <p className="text-xs text-center text-white">Version: {APP_VERSION}</p>
      )}
      <ChatIcon />
    </div>
  );
};

export default Welcome;
