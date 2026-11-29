import React, { useState, useEffect } from 'react';
import { defaultCmsContent } from './data/defaultCmsContent';
import { initialInvoices } from './data/initialInvoices';
import {
  BillingCycle,
  CmsContent,
  InvoiceData,
  PlanCurrency,
  SubscriptionPlanId,
  TestimonialItem,
} from './types';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { FeaturesSection } from './components/FeaturesSection';
import { PricingSection } from './components/PricingSection';
import { PlansPageView } from './components/PlansPageView';
import { AboutSection } from './components/AboutSection';
import { HowItWorksSection } from './components/HowItWorksSection';
import { FaqSection } from './components/FaqSection';
import { TestimonialsSection } from './components/TestimonialsSection';
import { AddTestimonialModal } from './components/AddTestimonialModal';
import { CtaSection } from './components/CtaSection';
import { Footer } from './components/Footer';
import { InvoiceStudioView } from './components/InvoiceStudioView';
import { DashboardModal } from './components/DashboardModal';
import { EmailModal } from './components/EmailModal';
import { CmsAdminModal } from './components/CmsAdminModal';
import { AdminAuthModal } from './components/AdminAuthModal';
import { TermsPrivacyModal } from './components/TermsPrivacyModal';
import { SplashEntranceAnimation } from './components/SplashEntranceAnimation';
import { AuthWhiteScreenModal } from './components/AuthWhiteScreenModal';
import {
  SubscriptionCheckoutModal,
  InvoiceCheckoutPayload,
} from './components/SubscriptionCheckoutModal';
import { AuthProvider, useAuth } from './context/AuthContext';
import {
  saveInvoiceToFirestore,
  deleteInvoiceFromFirestore,
  subscribeToUserInvoices,
  subscribeToTestimonials,
  deleteTestimonialFromFirestore,
} from './services/firestoreService';
import { downloadInvoicePdf } from './utils/pdfExport';
import { calculateInvoiceMath } from './utils/invoiceCalculations';
import { usePageMeta } from './hooks/usePageMeta';
import { HomeAeoOverviewSection } from './components/HomeAeoOverviewSection';
import { ToolSeoBelowFold } from './components/ToolSeoBelowFold';
import { TemplatesHubPage } from './components/pages/TemplatesHubPage';
import { InvoiceTemplatePage } from './components/pages/InvoiceTemplatePage';
import { BlogHubPage } from './components/pages/BlogHubPage';
import { BlogPostPage } from './components/pages/BlogPostPage';
import { StaticInfoPage } from './components/pages/StaticInfoPage';
import {
  getBlogPostBySlug,
  getTemplateBySlug,
  HOME_FAQS,
  InvoiceTemplateDefinition,
  normalizePathname,
} from './data/seoPages';

const LOCAL_STORAGE_CMS_KEY = 'invobill_cms_data_v1';
const LOCAL_STORAGE_INVOICES_KEY = 'invobill_invoices_data_v1';
const LOCAL_STORAGE_ADMIN_AUTH_KEY = 'invobill_admin_auth_v1';

function AppContent() {
  const {
    currentUser,
    planEntitlements,
    isAuthReady,
    isAuthenticated,
    needsSignUpCompletion,
    isAuthModalOpen,
    openAuthModal,
    closeAuthModal,
  } = useAuth();

  const [cms, setCms] = useState<CmsContent>(() => {
    try {
      const saved =
        localStorage.getItem(LOCAL_STORAGE_CMS_KEY) ||
        localStorage.getItem('billnest_cms_data_v1') ||
        localStorage.getItem('invoiceify_cms_data_v1') ||
        localStorage.getItem('ledgerly_cms_data_v1');
      if (saved) {
        const cleansedJson = saved
          .replace(/Invoiceify/g, 'Invobill')
          .replace(/invoiceify/g, 'invobill')
          .replace(/Ledgerly/g, 'Invobill')
          .replace(/ledgerly/g, 'invobill')
          .replace(/Billnest/g, 'Invobill')
          .replace(/billnest/g, 'invobill')
          .replace(/Billsnest/g, 'Invobill')
          .replace(/billsnest/g, 'invobill');
        const parsed: CmsContent = JSON.parse(cleansedJson);
        if (parsed.about?.stats?.[1]?.label === 'Locked features') {
          parsed.hero.eyebrow = defaultCmsContent.hero.eyebrow;
          parsed.about = defaultCmsContent.about;
          parsed.features.title = defaultCmsContent.features.title;
          parsed.features.subtitle = defaultCmsContent.features.subtitle;
          if (parsed.faqs?.items?.[0]) {
            parsed.faqs.items[0] = defaultCmsContent.faqs.items[0];
          }
        }
        return parsed;
      }
    } catch (err) {
      console.warn('Failed to load saved CMS data from localStorage:', err);
    }
    return defaultCmsContent;
  });

  const [invoices, setInvoices] = useState<InvoiceData[]>(() => {
    try {
      const saved =
        localStorage.getItem(LOCAL_STORAGE_INVOICES_KEY) ||
        localStorage.getItem('billnest_invoices_data_v1') ||
        localStorage.getItem('invoiceify_invoices_data_v1') ||
        localStorage.getItem('ledgerly_invoices_data_v1');
      if (saved) {
        const cleansedJson = saved
          .replace(/Invoiceify/g, 'Invobill')
          .replace(/invoiceify/g, 'invobill')
          .replace(/Ledgerly/g, 'Invobill')
          .replace(/ledgerly/g, 'invobill')
          .replace(/Billnest/g, 'Invobill')
          .replace(/billnest/g, 'invobill')
          .replace(/Billsnest/g, 'Invobill')
          .replace(/billsnest/g, 'invobill');
        const parsed: InvoiceData[] = JSON.parse(cleansedJson);
        return parsed;
      }
    } catch (err) {
      console.warn('Failed to load saved invoices from localStorage:', err);
    }
    return initialInvoices;
  });

  const [pathname, setPathname] = useState<string>(() =>
    typeof window !== 'undefined' ? normalizePathname(window.location.pathname) : '/'
  );
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(
    initialInvoices[0]?.id || 'inv-101'
  );

  // Keep <title>, <meta description>, canonical, OG & Twitter tags synced on route transitions
  usePageMeta(pathname);

  const navigate = (targetPath: string) => {
    const cleanTarget = normalizePathname(targetPath);
    if (typeof window !== 'undefined') {
      if (normalizePathname(window.location.pathname) !== cleanTarget) {
        window.history.pushState({}, '', cleanTarget === '/' ? '/' : cleanTarget);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    setPathname(cleanTarget);
  };

  useEffect(() => {
    const onPopState = () => {
      setPathname(normalizePathname(window.location.pathname));
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const [dashboardOpen, setDashboardOpen] = useState(false);
  const [cmsAdminOpen, setCmsAdminOpen] = useState(false);
  const [emailModalOpen, setEmailModalOpen] = useState(false);
  const [emailModalMode, setEmailModalMode] = useState<'invoice' | 'reminder'>('invoice');
  const [adminAuthModalOpen, setAdminAuthModalOpen] = useState(false);
  const [termsPrivacyModalOpen, setTermsPrivacyModalOpen] = useState(false);
  const [termsPrivacyTab, setTermsPrivacyTab] = useState<'privacy' | 'terms'>('privacy');

  const [checkoutModalOpen, setCheckoutModalOpen] = useState(false);
  const [checkoutPlan, setCheckoutPlan] = useState<SubscriptionPlanId>('pro');
  const [checkoutCycle, setCheckoutCycle] = useState<BillingCycle>('monthly');
  const [checkoutCurrency, setCheckoutCurrency] = useState<PlanCurrency>('INR');
  const [invoiceCheckoutPayload, setInvoiceCheckoutPayload] =
    useState<InvoiceCheckoutPayload | null>(null);
  const [addTestimonialModalOpen, setAddTestimonialModalOpen] = useState(false);
  const [firestoreTestimonials, setFirestoreTestimonials] = useState<TestimonialItem[]>([]);

  // Admin authentication state
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState<boolean>(() => {
    try {
      return localStorage.getItem(LOCAL_STORAGE_ADMIN_AUTH_KEY) === 'true';
    } catch {
      return false;
    }
  });

  // Optional sign-in modal only opens when explicitly visiting /login or /signup
  useEffect(() => {
    if (isAuthReady && !isAuthenticated && !needsSignUpCompletion) {
      if (pathname === '/login' || window.location.hash === '#login') {
        openAuthModal('signin');
      } else if (pathname === '/signup' || window.location.hash === '#signup') {
        openAuthModal('signup');
      }
    }
  }, [isAuthReady, isAuthenticated, needsSignUpCompletion, pathname]);

  // Real-time Firestore synchronization for authenticated user's invoices
  useEffect(() => {
    if (currentUser?.id) {
      const unsubscribe = subscribeToUserInvoices(currentUser.id, (remoteInvoices) => {
        if (remoteInvoices && remoteInvoices.length > 0) {
          setInvoices(remoteInvoices);
          try {
            localStorage.setItem(LOCAL_STORAGE_INVOICES_KEY, JSON.stringify(remoteInvoices));
          } catch {}
        }
      });
      return () => unsubscribe();
    }
  }, [currentUser?.id]);

  // Real-time Firestore subscription for public customer testimonials
  useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    try {
      unsubscribe = subscribeToTestimonials((remoteTestimonials) => {
        setFirestoreTestimonials(remoteTestimonials);
      });
    } catch (err) {
      console.warn('Firestore testimonials subscription error:', err);
    }
    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, []);

  const handleDeleteFirestoreTestimonial = async (testimonialId: string) => {
    try {
      await deleteTestimonialFromFirestore(testimonialId);
      setFirestoreTestimonials((prev) => prev.filter((item) => item.id !== testimonialId));
    } catch (err) {
      console.warn('Failed to delete testimonial:', err);
    }
  };

  // When auth succeeds, automatically open the Dashboard!
  const handleAuthSuccessRedirectDashboard = () => {
    closeAuthModal();
    setDashboardOpen(true);
  };

  // Handle CMS open request with security PIN protection
  const handleRequestOpenCms = () => {
    if (isAdminAuthenticated) {
      setCmsAdminOpen(true);
    } else {
      setAdminAuthModalOpen(true);
    }
  };

  const handleAdminAuthSuccess = () => {
    setIsAdminAuthenticated(true);
    try {
      localStorage.setItem(LOCAL_STORAGE_ADMIN_AUTH_KEY, 'true');
    } catch {}
    setAdminAuthModalOpen(false);
    setCmsAdminOpen(true);
  };

  const handleLockAdmin = () => {
    setIsAdminAuthenticated(false);
    try {
      localStorage.removeItem(LOCAL_STORAGE_ADMIN_AUTH_KEY);
    } catch {}
    setCmsAdminOpen(false);
  };

  // Keyboard shortcut (Ctrl+Shift+A or Cmd+Shift+A) & URL Hash #admin listener for hidden owner access
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'A' || e.key === 'a')) {
        e.preventDefault();
        handleRequestOpenCms();
      }
    };

    const handleHashChange = () => {
      if (window.location.hash === '#admin') {
        handleRequestOpenCms();
      } else if (window.location.hash === '#login') {
        openAuthModal('signin');
      } else if (window.location.hash === '#signup') {
        openAuthModal('signup');
      } else if (window.location.hash === '#dashboard') {
        setDashboardOpen(true);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('hashchange', handleHashChange);
    if (window.location.hash === '#admin') {
      handleRequestOpenCms();
    } else if (window.location.hash === '#login') {
      openAuthModal('signin');
    } else if (window.location.hash === '#signup') {
      openAuthModal('signup');
    }

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('hashchange', handleHashChange);
    };
  }, [isAdminAuthenticated]);

  // Support legacy deep-link actions (/dashboard, /terms, /features, /pricing)
  useEffect(() => {
    if (pathname === '/dashboard') {
      setDashboardOpen(true);
    } else if (pathname === '/terms') {
      setTermsPrivacyTab('terms');
      setTermsPrivacyModalOpen(true);
    } else if (pathname === '/features') {
      setTimeout(() => {
        document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' });
      }, 150);
    } else if (pathname === '/pricing') {
      setTimeout(() => {
        document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth' });
      }, 150);
    }
  }, [pathname]);

  // Synchronize Google Search Console verification meta tag (per-page <title> is managed by usePageMeta)
  useEffect(() => {
    if (cms.brand?.googleSiteVerification) {
      let meta = document.querySelector('meta[name="google-site-verification"]');
      if (!meta) {
        meta = document.createElement('meta');
        meta.setAttribute('name', 'google-site-verification');
        document.head.appendChild(meta);
      }
      meta.setAttribute('content', cms.brand.googleSiteVerification);
    }
  }, [cms.brand?.googleSiteVerification]);

  // Persist invoices to localStorage and Firestore
  const saveInvoicesToStorage = (updatedList: InvoiceData[], changedInvoice?: InvoiceData) => {
    setInvoices(updatedList);
    try {
      localStorage.setItem(LOCAL_STORAGE_INVOICES_KEY, JSON.stringify(updatedList));
    } catch (err) {
      console.error('Failed to save invoices to localStorage:', err);
    }
    if (currentUser?.id && changedInvoice) {
      saveInvoiceToFirestore(currentUser.id, changedInvoice).catch((e) =>
        console.warn('Firestore invoice sync error:', e)
      );
    }
  };

  const handleSaveInvoice = (updatedInvoice: InvoiceData) => {
    const existingIndex = invoices.findIndex(
      (i) => i.id === updatedInvoice.id || i.invoiceNumber === updatedInvoice.invoiceNumber
    );
    let updatedList: InvoiceData[];
    if (existingIndex >= 0) {
      updatedList = [...invoices];
      updatedList[existingIndex] = updatedInvoice;
    } else {
      updatedList = [updatedInvoice, ...invoices];
    }
    saveInvoicesToStorage(updatedList, updatedInvoice);
    setSelectedInvoiceId(updatedInvoice.id || updatedInvoice.invoiceNumber);
  };

  const handleUpdateInvoiceStatus = (id: string, newStatus: InvoiceData['status']) => {
    let updatedTarget: InvoiceData | undefined;
    const updatedList = invoices.map((inv) => {
      if (inv.id === id || inv.invoiceNumber === id) {
        updatedTarget = { ...inv, status: newStatus };
        return updatedTarget;
      }
      return inv;
    });
    saveInvoicesToStorage(updatedList, updatedTarget);
  };

  const handleDeleteInvoice = (id: string) => {
    const updatedList = invoices.filter(
      (inv) => inv.id !== id && inv.invoiceNumber !== id
    );
    saveInvoicesToStorage(updatedList);
    if (currentUser?.id) {
      deleteInvoiceFromFirestore(currentUser.id, id).catch((e) =>
        console.warn('Firestore invoice delete error:', e)
      );
    }
    if (updatedList.length > 0) {
      setSelectedInvoiceId(updatedList[0].id || updatedList[0].invoiceNumber);
    } else {
      handleCreateNewInvoice();
    }
  };

  const handleDuplicateInvoice = (invoice: InvoiceData) => {
    const newInvoice: InvoiceData = {
      ...invoice,
      id: `inv-${Date.now()}`,
      invoiceNumber: `INV-00${Math.floor(40 + Math.random() * 50)}`,
      status: 'Draft',
      clientName: `${invoice.clientName} (Copy)`,
      issueDate: new Date().toISOString().split('T')[0],
      dueDate: new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
    };
    saveInvoicesToStorage([newInvoice, ...invoices], newInvoice);
    setSelectedInvoiceId(newInvoice.id);
    navigate('/invoice-generator');
  };

  const handleSelectInvoiceForEdit = (invoice: InvoiceData) => {
    setSelectedInvoiceId(invoice.id || invoice.invoiceNumber);
    setDashboardOpen(false);
    navigate('/invoice-generator');
  };

  const handleOpenUpgrade = (
    plan: SubscriptionPlanId = 'pro',
    cycle: BillingCycle = 'monthly',
    currency: PlanCurrency = 'INR'
  ) => {
    setInvoiceCheckoutPayload(null);
    setCheckoutPlan(plan === 'free' ? 'pro' : plan);
    setCheckoutCycle(cycle);
    setCheckoutCurrency(currency);
    setCheckoutModalOpen(true);
  };

  const handlePayInvoiceRazorpay = (inv: InvoiceData) => {
    const { grandTotal } = calculateInvoiceMath(inv);
    setInvoiceCheckoutPayload({
      invoiceNumber: inv.invoiceNumber,
      clientName: inv.clientName,
      clientEmail: inv.clientEmail,
      amountMajor: grandTotal,
      currency: inv.currency === '$' ? 'USD' : 'INR',
      businessName: inv.businessName || cms.brand.brandName || 'Invobill',
      onPaymentVerified: () => {
        handleUpdateInvoiceStatus(inv.id || inv.invoiceNumber, 'Paid');
      },
    });
    setCheckoutModalOpen(true);
  };

  const handleCreateNewInvoice = () => {
    const currentMonthPrefix = new Date().toISOString().slice(0, 7);
    const monthlyCount = invoices.filter((inv) =>
      (inv.issueDate || '').startsWith(currentMonthPrefix)
    ).length;

    if (
      planEntitlements.maxInvoicesPerMonth !== null &&
      monthlyCount >= planEntitlements.maxInvoicesPerMonth
    ) {
      setDashboardOpen(false);
      handleOpenUpgrade('pro');
      return;
    }

    // Default to configured brand name and professional billing email rather than personal Google account
    const businessTitle = cms.brand.brandName || 'Invobill Studio';
    const businessEmail = cms.brand.contactEmail || 'billing@invobill.app';

    const newInv: InvoiceData = {
      id: `inv-${Date.now()}`,
      businessName: businessTitle,
      businessEmail: businessEmail,
      businessLogoLetter: cms.brand.logoLetter || businessTitle.charAt(0).toUpperCase() || 'I',
      clientName: 'New Client',
      clientEmail: 'client@example.com',
      invoiceNumber: `INV-00${Math.floor(50 + Math.random() * 45)}`,
      issueDate: new Date().toISOString().split('T')[0],
      dueDate: new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
      currency: '₹',
      status: 'Draft',
      taxRate: 5,
      taxType: 'add',
      discountAmount: 0,
      discountType: 'amount',
      themeColor: cms.brand.primaryColor || '#FF5238',
      templateStyle: planEntitlements.allowedTemplates.includes('Modern')
        ? 'Modern'
        : 'Minimal',
      hideWatermark: true,
      notes: 'Thank you for your business.',
      bankDetails: cms.brand.defaultBankDetails || {
        bankName: 'HDFC Bank Ltd',
        accountName: businessTitle,
        accountNumber: '50200084729103',
        routingCode: 'HDFC0001234',
        iban: 'IN50HDFC00012345020008472',
        upiId: 'invobill@hdfcbank',
        paymentInstructions: 'Please specify invoice number in wire transfer reference.',
      },
      items: [
        { id: `item-${Date.now()}`, description: 'Web design & Development', quantity: 1, rate: 25000 },
      ],
    };

    saveInvoicesToStorage([newInv, ...invoices], newInv);
    setSelectedInvoiceId(newInv.id);
    setDashboardOpen(false);
    navigate('/invoice-generator');
  };

  const handleUseTemplate = (template: InvoiceTemplateDefinition) => {
    const sample = template.sampleInvoice;
    const newInv: InvoiceData = {
      ...sample,
      id: `inv-${template.slug}-${Date.now()}`,
      issueDate: new Date().toISOString().split('T')[0],
      dueDate: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
      businessLogoLetter: sample.businessName.charAt(0).toUpperCase() || 'I',
      taxType: 'add',
      discountType: 'amount',
      hideWatermark: true,
      bankDetails: cms.brand.defaultBankDetails,
      items: sample.items.map((item, idx) => ({
        ...item,
        id: `item-${Date.now()}-${idx}`,
      })),
    };

    saveInvoicesToStorage([newInv, ...invoices], newInv);
    setSelectedInvoiceId(newInv.id);
    setDashboardOpen(false);
    navigate('/invoice-generator');
  };

  // Support deep links like /invoice-generator?template=gst-invoice
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (pathname === '/invoice-generator' || pathname === '/create') {
      const params = new URLSearchParams(window.location.search);
      const tplSlug = params.get('template');
      if (tplSlug) {
        const tpl = getTemplateBySlug(tplSlug);
        if (tpl) {
          handleUseTemplate(tpl);
          window.history.replaceState({}, '', '/invoice-generator');
        }
      }
    }
  }, [pathname]);

  const handleOpenEmailModal = (invoice: InvoiceData) => {
    setSelectedInvoiceId(invoice.id || invoice.invoiceNumber);
    setEmailModalMode('invoice');
    setEmailModalOpen(true);
  };

  const handleSendReminderModal = (invoice: InvoiceData) => {
    setSelectedInvoiceId(invoice.id || invoice.invoiceNumber);
    setEmailModalMode('reminder');
    setEmailModalOpen(true);
  };

  const handleEmailSuccess = (invoiceId: string) => {
    const target = invoices.find(
      (inv) => inv.id === invoiceId || inv.invoiceNumber === invoiceId
    );
    if (emailModalMode === 'invoice' || target?.status === 'Draft') {
      handleUpdateInvoiceStatus(invoiceId, 'Sent');
    }
  };

  const handleDownloadPdf = (invoice: InvoiceData) => {
    downloadInvoicePdf(invoice, cms.brand.brandName);
  };

  const handleSaveCms = (updated: CmsContent) => {
    setCms(updated);
    try {
      localStorage.setItem(LOCAL_STORAGE_CMS_KEY, JSON.stringify(updated));
    } catch (err) {
      console.error('Failed to save CMS state to localStorage:', err);
    }
  };

  const handleResetCms = () => {
    setCms(defaultCmsContent);
    try {
      localStorage.removeItem(LOCAL_STORAGE_CMS_KEY);
    } catch (err) {
      console.error('Failed to clear CMS localStorage:', err);
    }
  };

  const activeInvoice =
    invoices.find((i) => i.id === selectedInvoiceId || i.invoiceNumber === selectedInvoiceId) ||
    invoices[0];

  const isGeneratorRoute = pathname === '/invoice-generator' || pathname === '/create';
  const isPlansRoute = pathname === '/plans';
  const isTemplatesHubRoute = pathname === '/templates';
  const activeTemplate = pathname.startsWith('/templates/')
    ? getTemplateBySlug(pathname.replace('/templates/', ''))
    : undefined;
  const isBlogHubRoute = pathname === '/blog';
  const activeBlogPost = pathname.startsWith('/blog/')
    ? getBlogPostBySlug(pathname.replace('/blog/', ''))
    : undefined;
  const staticInfoRoute: 'about' | 'contact' | 'privacy' | null =
    pathname === '/about'
      ? 'about'
      : pathname === '/contact'
      ? 'contact'
      : pathname === '/privacy'
      ? 'privacy'
      : null;

  const homeFaqData = {
    title: 'Frequently Asked Questions',
    subtitle: 'Honest answers about free PDF invoicing, zero signup, zero watermark, GST fields, and data privacy.',
    items: HOME_FAQS.map((item, idx) => ({
      id: `home-faq-${idx + 1}`,
      question: item.question,
      answer: item.answer,
      category: 'General',
    })),
  };

  const renderFooter = () => (
    <Footer
      brand={cms.brand}
      onNavigate={navigate}
      onOpenCms={handleRequestOpenCms}
      onOpenGenerator={handleCreateNewInvoice}
      onOpenDashboard={() => setDashboardOpen(true)}
      onOpenPlans={() => navigate('/plans')}
      onOpenPrivacy={() => navigate('/privacy')}
      onOpenTerms={() => {
        setTermsPrivacyTab('terms');
        setTermsPrivacyModalOpen(true);
      }}
      isAdminAuthenticated={isAdminAuthenticated}
    />
  );

  return (
    <div
      className="min-h-screen text-[var(--foreground)] bg-[var(--background)] selection:bg-[var(--accent)] selection:text-[var(--primary)]"
    >
      {/* Universal Top Header Bar (shown on Home, Templates, Blog, About, Contact, Privacy) */}
      {!isGeneratorRoute && !isPlansRoute && (
        <Header
          brand={cms.brand}
          currentPath={pathname}
          onNavigate={navigate}
          onOpenCms={handleRequestOpenCms}
          onOpenGenerator={handleCreateNewInvoice}
          onOpenDashboard={() => setDashboardOpen(true)}
          onOpenUpgrade={(plan) => handleOpenUpgrade(plan)}
          onOpenPlans={() => navigate('/plans')}
          isAdminOpen={cmsAdminOpen}
          isAdminAuthenticated={isAdminAuthenticated}
          onLockAdmin={handleLockAdmin}
        />
      )}

      {isGeneratorRoute ? (
        /* /invoice-generator — Interactive Free Invoice Builder + Short SEO/AEO Guide & FAQ below */
        <>
          <InvoiceStudioView
            brand={cms.brand}
            invoices={invoices}
            selectedInvoiceId={selectedInvoiceId}
            onBackToLanding={() => navigate('/')}
            onSaveInvoice={handleSaveInvoice}
            onDeleteInvoice={handleDeleteInvoice}
            onSelectInvoiceById={(id) => setSelectedInvoiceId(id)}
            onCreateNew={handleCreateNewInvoice}
            onOpenEmail={handleOpenEmailModal}
            onOpenDashboard={() => setDashboardOpen(true)}
            onOpenUpgrade={(plan) => handleOpenUpgrade(plan)}
            onPayInvoiceRazorpay={handlePayInvoiceRazorpay}
          />
          <ToolSeoBelowFold onNavigate={navigate} />
          {renderFooter()}
        </>
      ) : isPlansRoute ? (
        /* Dedicated Plans & Comparison Page */
        <PlansPageView
          brand={cms.brand}
          onBackToLanding={() => navigate('/')}
          onSelectPlan={(planId, cycle, currency) =>
            handleOpenUpgrade(planId, cycle, currency)
          }
          onOpenGenerator={handleCreateNewInvoice}
          onOpenDashboard={() => setDashboardOpen(true)}
        />
      ) : isTemplatesHubRoute ? (
        <>
          <TemplatesHubPage onNavigate={navigate} onUseTemplate={handleUseTemplate} />
          {renderFooter()}
        </>
      ) : activeTemplate ? (
        <>
          <InvoiceTemplatePage
            template={activeTemplate}
            onNavigate={navigate}
            onUseTemplate={handleUseTemplate}
          />
          {renderFooter()}
        </>
      ) : isBlogHubRoute ? (
        <>
          <BlogHubPage onNavigate={navigate} />
          {renderFooter()}
        </>
      ) : activeBlogPost ? (
        <>
          <BlogPostPage
            post={activeBlogPost}
            onNavigate={navigate}
            onUseTemplate={handleUseTemplate}
          />
          {renderFooter()}
        </>
      ) : staticInfoRoute ? (
        <>
          <StaticInfoPage page={staticInfoRoute} onNavigate={navigate} />
          {renderFooter()}
        </>
      ) : (
        /* / (Home Page) — Single H1 Hero + What is Invobill + 3-Step Guide + Templates + Real FAQs */
        <main>
          <HeroSection
            hero={cms.hero}
            brand={cms.brand}
            onOpenGenerator={handleCreateNewInvoice}
            onOpenDashboard={() => setDashboardOpen(true)}
            onOpenCms={handleRequestOpenCms}
          />

          <HomeAeoOverviewSection
            onNavigate={navigate}
            onUseTemplate={handleUseTemplate}
          />

          <FeaturesSection
            features={cms.features}
            primaryColor={cms.brand.primaryColor}
          />

          <PricingSection
            onSelectPlan={(planId, cycle, currency) =>
              handleOpenUpgrade(planId, cycle, currency)
            }
            onOpenGenerator={handleCreateNewInvoice}
            onOpenPlansPage={() => navigate('/plans')}
          />

          <AboutSection
            about={cms.about}
            brandName={cms.brand?.brandName || 'Invobill'}
            primaryColor={cms.brand.primaryColor}
          />

          <FaqSection
            faqs={homeFaqData}
            primaryColor={cms.brand.primaryColor}
          />

          <TestimonialsSection
            testimonials={cms.testimonials}
            firestoreTestimonials={firestoreTestimonials}
            primaryColor={cms.brand.primaryColor}
            onOpenAddTestimonial={() => setAddTestimonialModalOpen(true)}
            onDeleteTestimonial={handleDeleteFirestoreTestimonial}
          />

          <CtaSection
            cta={cms.cta}
            brand={cms.brand}
            onOpenGenerator={handleCreateNewInvoice}
          />

          {renderFooter()}
        </main>
      )}

      {/* Account Switcher Modal (Post-Authentication) */}
      <AuthWhiteScreenModal
        isOpen={isAuthModalOpen}
        required={false}
        onClose={closeAuthModal}
        onSuccessRedirectDashboard={handleAuthSuccessRedirectDashboard}
        brandName={cms.brand?.brandName || 'Invobill'}
        tagline={cms.brand?.tagline || 'Invoices, paid faster'}
        logoLetter={cms.brand?.logoLetter || 'I'}
      />

      {/* Terms of Service & Privacy Policy Modal */}
      <TermsPrivacyModal
        isOpen={termsPrivacyModalOpen}
        onClose={() => setTermsPrivacyModalOpen(false)}
        initialTab={termsPrivacyTab}
        brandName={cms.brand?.brandName || 'Invobill'}
        contactEmail={cms.brand?.contactEmail || 'hello@invobill.app'}
      />

      {/* Live Invoices Dashboard Modal */}
      <DashboardModal
        isOpen={dashboardOpen}
        onClose={() => setDashboardOpen(false)}
        invoices={invoices}
        brand={cms.brand}
        onSelectInvoice={handleSelectInvoiceForEdit}
        onCreateNewInvoice={handleCreateNewInvoice}
        onUpdateInvoiceStatus={handleUpdateInvoiceStatus}
        onDeleteInvoice={handleDeleteInvoice}
        onDuplicateInvoice={handleDuplicateInvoice}
        onDownloadPdf={handleDownloadPdf}
        onEmailInvoice={handleOpenEmailModal}
        onSendReminder={handleSendReminderModal}
        onOpenUpgrade={(plan) => handleOpenUpgrade(plan)}
      />

      {/* Razorpay Subscription & Invoice Checkout Modal */}
      <SubscriptionCheckoutModal
        isOpen={checkoutModalOpen}
        onClose={() => {
          setCheckoutModalOpen(false);
          setInvoiceCheckoutPayload(null);
        }}
        initialPlan={checkoutPlan}
        initialCycle={checkoutCycle}
        initialCurrency={checkoutCurrency}
        invoiceCheckout={invoiceCheckoutPayload}
      />

      {/* Email Invoice / Payment Reminder Share Modal */}
      <EmailModal
        isOpen={emailModalOpen}
        onClose={() => setEmailModalOpen(false)}
        invoice={activeInvoice || null}
        brand={cms.brand}
        mode={emailModalMode}
        onSendSuccess={handleEmailSuccess}
      />

      {/* Master Admin PIN Verification Gate Modal */}
      <AdminAuthModal
        isOpen={adminAuthModalOpen}
        onClose={() => setAdminAuthModalOpen(false)}
        onSuccess={handleAdminAuthSuccess}
        correctPin={cms.brand.adminPin || '1234'}
        brandName={cms.brand.brandName || 'Invobill'}
      />

      {/* Add Testimonial Modal (Firestore Backed) */}
      <AddTestimonialModal
        isOpen={addTestimonialModalOpen}
        onClose={() => setAddTestimonialModalOpen(false)}
        onSubmitted={(created) => {
          setFirestoreTestimonials((prev) => [
            created,
            ...prev.filter((item) => item.id !== created.id),
          ]);
        }}
      />

      {/* Protected Live CMS Admin Modal */}
      <CmsAdminModal
        cms={cms}
        isOpen={cmsAdminOpen}
        onClose={() => setCmsAdminOpen(false)}
        onSave={handleSaveCms}
        onReset={handleResetCms}
        onLockAdmin={handleLockAdmin}
      />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
