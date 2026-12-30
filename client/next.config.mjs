/** @type {import('next').NextConfig} */
const nextConfig = {
    images: {
        remotePatterns: [
            {
                protocol: "https",
                hostname: "desirediv-storage.blr1.digitaloceanspaces.com",
            },
            {
                protocol: "https",
                hostname: "pub-67f953912205445f932ab892164f22e5.r2.dev",
            },
        ]
    },
    // Short address for cards and social posts
    redirects: async () => [
        { source: "/luxe", destination: "/category/luxe", permanent: false },
        { source: "/industries", destination: "/", permanent: false },
        { source: "/why-us", destination: "/about", permanent: false },
        { source: "/account/returns", destination: "/return-policy", permanent: false },
        { source: "/profile", destination: "/account", permanent: false },
        { source: "/warranty", destination: "/return-policy", permanent: false },
    ],
    experimental: {
        webpackBuildWorker: false,
    }
};

export default nextConfig;
