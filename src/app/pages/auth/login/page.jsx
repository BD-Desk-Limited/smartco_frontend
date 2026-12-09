'use client';
import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import PictureCarousel from '@/components/auth/PictureCarousel';
import LoginForm from '@/components/auth/LoginForm';
import { FaChevronLeft, FaHome } from 'react-icons/fa';

const page = () => {
  return (
    <div className="min-h-dvh w-full bg-white text-text-black text-base flex items-center flex-row justify-center">
      <div className="hidden md:block w-1/2 h-dvh md:px-[5vw] lg:px-[10vw] py-[10vh]">
        <PictureCarousel />
      </div>
      <div className="w-full md:w-1/2 px-5 sm:px-10 md:px-[5vw] lg:px-[10vw] py-16 md:py-8 items-center justify-center">
        <LoginForm />
      </div>
      <Link
        href="/pages/splash/splash3"
        className="absolute top-5 left-5 z-10 flex items-center justify-center p-3 hover:bg-gray-shadow7 rounded-full transition-colors duration-300"
      >
        <FaChevronLeft
          className="md:top-5 md:left-5 text-brand-blue hover:text-blue-shadow3"
          size={30}
        />
        <FaHome
          className="md:top-5 md:left-12 text-brand-blue hover:text-blue-shadow3"
          size={30}
        />
      </Link>
      {/*copy right footer subtexts */}

      <div className="absolute bottom-5 left-5 text-sm">
        <p className="">
          All rights reserved -
          <Link
            href={process.env.NEXT_PUBLIC_WEBSITE_URL}
            target="_blank"
            className="text-brand-blue hover:underline"
          >
            {' '}
            BD-Desk Limited
          </Link>{' '}
          &copy; {new Date().getFullYear()}{' '}
          <Link
            href={process.env.NEXT_PUBLIC_WEBSITE_URL}
            target="_blank"
            className="text-brand-blue hover:underline"
          >
            | Privacy Policy
          </Link>{' '}
          |{' '}
          <Link
            href={process.env.NEXT_PUBLIC_WEBSITE_URL}
            target="_blank"
            className="text-brand-blue hover:underline"
          >
            Terms of Service
          </Link>
        </p>
      </div>
    </div>
  );
};

export default page;
