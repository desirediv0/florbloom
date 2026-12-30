import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponsive } from "../utils/ApiResponsive.js";
import { prisma } from "../config/db.js";
import { getFileUrl } from "../utils/deleteFromS3.js";
import { emailEnquiry, readEnquiry } from "../utils/enquiry.js";

/**
 * Get blog posts with pagination
 */
const getBlogPosts = asyncHandler(async (req, res) => {
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 9;
  const skip = (page - 1) * limit;
  const categorySlug = req.query.category;

  try {
    // Build where clause based on filters
    const where = { isPublished: true };
    if (categorySlug) {
      where.categories = {
        some: {
          slug: categorySlug,
        },
      };
    }

    // Get total count for pagination
    const totalPosts = await prisma.blogPost.count({ where });

    // Get blog posts with pagination
    const posts = await prisma.blogPost.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
      include: {
        categories: true,
        author: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
      },
    });

    // Add full URL to coverImage for all posts
    const postsWithUrls = posts.map((post) => ({
      ...post,
      coverImageUrl: post.coverImage ? getFileUrl(post.coverImage) : null,
    }));

    return res.status(200).json(
      new ApiResponsive(200, {
        posts: postsWithUrls,
        pagination: {
          page,
          limit,
          totalPages: Math.ceil(totalPosts / limit),
          totalPosts,
        },
      })
    );
  } catch (error) {
    console.error("Error fetching blog posts:", error);
    throw new ApiError(500, "Failed to fetch blog posts");
  }
});

/**
 * Get a single blog post by slug
 */
const getBlogPostBySlug = asyncHandler(async (req, res) => {
  const { slug } = req.params;

  try {
    // Find post by slug
    const post = await prisma.blogPost.findUnique({
      where: { slug, isPublished: true },
      include: {
        categories: true,
        author: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
      },
    });

    if (!post) {
      throw new ApiError(404, "Blog post not found");
    }

    // Add full URL to coverImage
    if (post.coverImage) {
      post.coverImageUrl = getFileUrl(post.coverImage);
    }

    // Get related posts (posts with the same categories)
    let relatedPosts = [];
    if (post.categories.length > 0) {
      // Get category IDs from the current post
      const categoryIds = post.categories.map((cat) => cat.id);

      relatedPosts = await prisma.blogPost.findMany({
        where: {
          id: { not: post.id },
          isPublished: true,
          categories: {
            some: {
              id: { in: categoryIds },
            },
          },
        },
        take: 3,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          title: true,
          slug: true,
          summary: true,
          coverImage: true,
          createdAt: true,
        },
      });

      // Add full URL to coverImage for related posts
      relatedPosts = relatedPosts.map((p) => ({
        ...p,
        coverImageUrl: p.coverImage ? getFileUrl(p.coverImage) : null,
      }));
    }

    return res.status(200).json(
      new ApiResponsive(200, {
        post,
        relatedPosts,
      })
    );
  } catch (error) {
    if (error.statusCode === 404) {
      throw error;
    }
    console.error("Error fetching blog post:", error);
    throw new ApiError(500, "Failed to fetch blog post");
  }
});

/**
 * Get blog categories
 */
const getBlogCategories = asyncHandler(async (req, res) => {
  try {
    // Get all published categories
    const categories = await prisma.blogCategory.findMany({
      orderBy: { name: "asc" },
    });

    // Count posts for each category
    const categoriesWithCount = await Promise.all(
      categories.map(async (category) => {
        const postCount = await prisma.blogPost.count({
          where: {
            isPublished: true,
            categories: {
              some: {
                id: category.id,
              },
            },
          },
        });

        return {
          ...category,
          postCount,
        };
      })
    );

    return res.status(200).json(new ApiResponsive(200, categoriesWithCount));
  } catch (error) {
    console.error("Error fetching blog categories:", error);
    throw new ApiError(500, "Failed to fetch blog categories");
  }
});

/**
 * Get about page content
 */
const getAboutPageContent = asyncHandler(async (req, res) => {
  try {
    // Try to get content from database
    const aboutContent = await prisma.pageContent.findUnique({
      where: { slug: "about" },
    });

    if (aboutContent) {
      return res.status(200).json(new ApiResponsive(200, aboutContent));
    }

    // If no content exists in the database, return the fallback content
    return res.status(200).json(
      new ApiResponsive(200, {
        title: "About Us",
        content:
          "<p>Florbloom sells flowers, cakes, plants and personalised gifts, delivered in Delhi and Gurugram.</p>",
        metaTitle: "About Us | Florbloom",
        metaDescription: "Flowers, cakes, plants and personalised gifts, delivered in Delhi and Gurugram.",
      })
    );
  } catch (error) {
    console.error("Error fetching about page content:", error);
    throw new ApiError(500, "Failed to fetch about page content");
  }
});

/**
 * Get shipping policy content
 */
const getShippingPolicy = asyncHandler(async (req, res) => {
  try {
    // Try to get content from database
    const shippingContent = await prisma.pageContent.findUnique({
      where: { slug: "shipping" },
    });

    if (shippingContent) {
      return res.status(200).json(new ApiResponsive(200, shippingContent));
    }

    // If no content exists in the database, return the fallback content
    return res.status(200).json(
      new ApiResponsive(200, {
        title: "Shipping Policy",
        content:
          "<p>We deliver in Delhi and Gurugram. Enter your pincode on a product page to see the delivery times and charges.</p>",
        metaTitle: "Shipping Policy | Florbloom",
        metaDescription: "Where and when Florbloom delivers.",
      })
    );
  } catch (error) {
    console.error("Error fetching shipping policy:", error);
    throw new ApiError(500, "Failed to fetch shipping policy");
  }
});

/**
 * Get FAQs
 */
const getFaqs = asyncHandler(async (req, res) => {
  try {
    // Get FAQs from database
    const faqs = await prisma.fAQ.findMany({
      where: { isPublished: true },
      orderBy: [{ category: "asc" }, { order: "asc" }],
    });

    return res.status(200).json(
        new ApiResponsive(200, {
          faqs,
          metaTitle: "Frequently Asked Questions | Florbloom",
          metaDescription:
            "Find answers to common questions about our products and services.",
        })
    );
  } catch (error) {
    console.error("Error fetching FAQs:", error);
    throw new ApiError(500, "Failed to fetch FAQs");
  }
});

/**
 * Submit contact form
 */
const submitContactForm = asyncHandler(async (req, res) => {
  const enquiry = await prisma.contactSubmission.create({ data: readEnquiry(req.body) });
  emailEnquiry(enquiry);
  return res.status(201).json(
    new ApiResponsive(201, {
      message: "Your message has been sent successfully. We will contact you soon!",
    })
  );
});

/**
 * Get contact page information
 */
const getContactInfo = asyncHandler(async (req, res) => {
  try {
    // Try to get content from database
    const contactContent = await prisma.pageContent.findUnique({
      where: { slug: "contact" },
    });

    // If exists in database, return that content
    if (contactContent) {
      const contactData = {
        ...contactContent,
        // You can override or add specific fields as needed
        mapCoordinates: {
          lat: 19.076,
          lng: 72.8777,
        },
        socialLinks: {
          facebook: "https://www.facebook.com/yourbrand",
          instagram: "https://www.instagram.com/yourbrand",
          twitter: "https://www.twitter.com/yourbrand",
        },
      };

      return res.status(200).json(new ApiResponsive(200, contactData));
    }

    // Default fallback contact info
    const contactInfo = {
      address: "Your Store Address, City, State",
      phone: "+91 76783 36268",
      email: "admin@yourdomain.com",
      hours: "Monday - Saturday: 9:00 AM - 9:00 PM",
      mapCoordinates: {
        lat: 28.4595,
        lng: 77.0266,
      },
      socialLinks: {
        facebook: "https://www.facebook.com/yourbrand",
        instagram: "https://www.instagram.com/yourbrand",
        twitter: "https://www.twitter.com/yourbrand",
      },
      metaTitle: "Contact Us | Florbloom",
      metaDescription:
        "Contact Florbloom about an order, a gift or an event.",
    };

    return res.status(200).json(new ApiResponsive(200, contactInfo));
  } catch (error) {
    console.error("Error fetching contact info:", error);
    throw new ApiError(500, "Failed to fetch contact information");
  }
});

export {
  getBlogPosts,
  getBlogPostBySlug,
  getBlogCategories,
  getAboutPageContent,
  getShippingPolicy,
  getFaqs,
  submitContactForm,
  getContactInfo,
};
