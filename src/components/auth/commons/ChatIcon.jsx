import React from 'react';
import { motion } from 'framer-motion';
import Image from 'next/image';
import Link from 'next/link';

// the welcome page's chat button: the Chatbox (complaints to SmartCo, no sign-in on a trusted device)

const ChatIcon = () => {
  return (
    <motion.div
      className="absolute bottom-3 right-8 cursor-pointer"
      animate={{
        y: [0, -15, 5], // Moves the button up and down to create a bounce
      }}
      transition={{
        duration: 0.8,
        repeat: Infinity,
        repeatType: 'loop',
        ease: 'easeInOut',
      }}
    >
      <Link
        href="/pages/splash/open-pages/support"
        aria-label="Chat with SmartCo support"
      >
        <Image
          src="/assets/chatbox.png"
          alt=""
          width={80}
          height={70}
          style={{ height: 'auto' }}
        />
      </Link>
    </motion.div>
  );
};

export default ChatIcon;
