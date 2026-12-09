// src/App.jsx
import React, { useEffect } from 'react';
import { Helmet } from 'react-helmet-async'; // Already have HelmetProvider in main.jsx
import './styles/global.css';
import GTMPageView from './components/GTMPageView';
import ScrollToTop from "./components/ScrollToTop";
import { CalendlyGlobalTracking } from './components/CalendlyBooking';

import { BrowserRouter as Router, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import Navigation from './components/Navigation';
import TopNavigation from './components/TopNavigation';
import TopNavigationEs from './components/es/TopNavigationEs';
import NavigationEs from './components/es/NavigationEs';
import Home from './pages/Home';
import AboutUs from './pages/AboutUs';
import WhyChooseUsPage from './pages/WhyChooseUsPage';
import LegalPaternityTests from './pages/LegalPaternityTests';
import PeaceOfMindPaternityTests from './pages/PeaceOfMindPaternityTests';
import ImmigrationDNATests from './pages/ImmigrationDNATests';
import GrandparentagePage from './pages/GrandparentageTests';
import Siblingship from './pages/Siblingship';
import Appointments from './pages/Appointments';
import FAQ from './pages/FAQ';
import GetResults from './pages/GetResults';
import ResetPassword from './pages/ResetPassword';
import AdminRoute from './components/AdminRoute';
import RecoveryRedirect from './components/RecoveryRedirect';
import CustomerListPage from './admin/pages/CustomerListPage';
import CustomerProfilePage from './admin/pages/CustomerProfilePage';
import ConsentEntry from './admin/kiosk/StartConsentFromProfile';
import KioskHome from './admin/kiosk/KioskHome';
import KioskFlow from './admin/kiosk/KioskFlow';
import ResultsUploadPage from './admin/pages/ResultsUploadPage';
import EmailImportPage from './admin/pages/EmailImportPage';
import MyResults from './pages/MyResults';
import MyResultsPage from './pages/MyResultsPage';
import BookAppointment from './pages/BookAppointment';
import AABBAccreditedDNATestingDenver from './pages/AABBAccreditedDNATestingDenver';
import AppointmentFormPage from './pages/AppointmentFormPage';
import AppointmentWizard from './pages/AppointmentWizard';
import Prenatal from './pages/Prenatal';
import DNATestingDenverPage from './pages/DNATestingDenverPage';
import DNATestingColorado from './pages/DNATestingColorado';
import PaternityTestColorado from './pages/PaternityTestColorado';
import Services from './pages/Services';
import LegalPaternityTesting from './pages/services/LegalPaternityTesting';
import LegalPaternityTestingDenver from './pages/services/LegalPaternityTestingDenver';
import NonLegalPaternityTesting from './pages/services/NonLegalPaternityTesting';
import ImmigrationDNATesting from './pages/services/ImmigrationDNATesting';
import PrenatalPaternityTesting from './pages/services/PrenatalPaternityTesting';
import NonLegalPaternityTestingDenver from './pages/services/NonLegalPaternityTestingDenver';
import SiblingshipTesting from './pages/services/SiblingshipTesting';
import GrandparentageTesting from './pages/services/GrandparentageTesting';
import DiscreetDNATesting from './pages/DiscreetDNATesting';
import DiscreetDNATestingService from './pages/services/DiscreetDNATesting';
import ForensicDNAAnalysis from './pages/ForensicDNAAnalysis';
import ForensicDNAAnalysisService from './pages/services/ForensicDNAAnalysis';
import AvuncularDNATesting from './pages/services/AvuncularDNATesting';
import InfidelityDNATesting from './pages/services/InfidelityDNATesting';
import GenderRevealDNATesting from './pages/services/GenderRevealDNATesting';
import TwinZygosityTesting from './pages/services/TwinZygosityTesting';
import YStrDNATesting from './pages/services/YStrDNATesting';
import MtdnaTesting from './pages/services/MtdnaTesting';
import LifestyleAncestryDNATesting from './pages/services/LifestyleAncestryDNATesting';
import HealthyWeightDNATest from './pages/services/HealthyWeightDNATest';
import GpsOriginsDNATest from './pages/services/GpsOriginsDNATest';
import AtHomeDNAKits from './pages/services/AtHomeDNAKits';
import PostmortemPaternityTesting from './pages/services/PostmortemPaternityTesting';
import SingleDNAProfile from './pages/services/SingleDNAProfile';
import CheckoutDomestic from './pages/CheckoutDomestic';
import CheckoutInternational from './pages/CheckoutInternational';
import ShopCollection from './pages/shop/ShopCollection';
import AtHomePaternityTest from './pages/shop/AtHomePaternityTest';
import AtHomePaternityTestMultipleChildren from './pages/shop/AtHomePaternityTestMultipleChildren';
import PeaceOfMindDNATestProduct from './pages/shop/PeaceOfMindDNATestProduct';
import MultiLocationPaternityDNATest from './pages/shop/MultiLocationPaternityDNATest';
import FastTrackResultsUpgrade from './pages/shop/FastTrackResultsUpgrade';
import PaternityDNATest from './pages/shop/PaternityDNATest';
import ProductPage from './pages/shop/ProductPage';
import GrandparentDNATest from './pages/shop/GrandparentDNATest';
import GrandparentProductPage from './pages/shop/GrandparentProductPage';
import SiblingDNATest from './pages/shop/SiblingDNATest';
import SiblingProductPage from './pages/shop/SiblingProductPage';
import DiscreetDNATest from './pages/shop/DiscreetDNATest';
import DiscreetProductPage from './pages/shop/DiscreetProductPage';
import Confirmation from './pages/Confirmation';
import FamilyRelationshipDNA from './pages/FamilyRelationshipDNA';
import MileHighDNACorner from './pages/MileHighDNACorner';
import PrenatalDNACost from './pages/mile-high-dna-corner/PrenatalDNACost';
import PrenatalDNAGuide from './pages/mile-high-dna-corner/PrenatalDNAGuide';
import DNATestingTypes from './pages/DNATestingTypes';
import LegalVsNonLegal from './pages/mile-high-dna-corner/LegalVsNonLegal';
import HomeDNATestAccuracy from './pages/mile-high-dna-corner/HomeDNATestAccuracy';
import AnswersMatterMost from './pages/mile-high-dna-corner/AnswersMatterMost';
import WhatToExpectNIPP from './pages/mile-high-dna-corner/WhatToExpectNIPP';
import BestAtHomePaternityDNAKit from './pages/mile-high-dna-corner/BestAtHomePaternityDNAKit';
import BilingualDNATestingDenver from './pages/mile-high-dna-corner/BilingualDNATestingDenver';
import LegalDNACostGuide from './pages/mile-high-dna-corner/LegalDNACostGuide';
import NonLegalDNACostGuide from './pages/mile-high-dna-corner/NonLegalDNACostGuide';
import NotFound from './pages/NotFound';
import PrivacyPolicy from './pages/PrivacyPolicy';

// Guide pages
import GuidesIndex from './pages/guides/GuidesIndex';
import DNATestingDenverGuide from './pages/guides/DNATestingDenverGuide';
import PrenatalDNATestCostGuide from './pages/guides/PrenatalDNATestCostGuide';
import LegalDNATestCostGuide from './pages/guides/LegalDNATestCostGuide';
import NonLegalDNATestCostGuide from './pages/guides/NonLegalDNATestCostGuide';
import HowDNATestingWorks from './pages/guides/HowDNATestingWorks';
import HowAccurateIsDNATesting from './pages/guides/HowAccurateIsDNATesting';
import HowLongDoesDNATestingTake from './pages/guides/HowLongDoesDNATestingTake';
import DNATestingResultsExplained from './pages/guides/DNATestingResultsExplained';
import HowToPrepareForADNATest from './pages/guides/HowToPrepareForADNATest';
import CourtAdmissibleDNATesting from './pages/guides/CourtAdmissibleDNATesting';
import ChainOfCustodyDNATesting from './pages/guides/ChainOfCustodyDNATesting';
import DNATestForCourt from './pages/guides/DNATestForCourt';
import DNATestForChildCustody from './pages/guides/DNATestForChildCustody';
import DNATestWithoutTheFather from './pages/guides/DNATestWithoutTheFather';
import DNATestWhilePregnant from './pages/guides/DNATestWhilePregnant';
import PrenatalPaternityTestAccuracy from './pages/guides/PrenatalPaternityTestAccuracy';
import PrenatalPaternityTestSafety from './pages/guides/PrenatalPaternityTestSafety';
import PrenatalDNATestTimeline from './pages/guides/PrenatalDNATestTimeline';
import PrenatalDNATestCostBreakdown from './pages/guides/PrenatalDNATestCostBreakdown';
import ImmigrationDNATestingProcess from './pages/guides/ImmigrationDNATestingProcess';
import USCISDNATesting from './pages/guides/USCISDNATesting';
import AABBLabsForImmigration from './pages/guides/AABBLabsForImmigration';
import EmbassyDNATesting from './pages/guides/EmbassyDNATesting';
import ImmigrationDNATestTimeline from './pages/guides/ImmigrationDNATestTimeline';
import GrandparentDNATestingExplained from './pages/guides/GrandparentDNATestingExplained';
import SiblingshipDNATestingExplained from './pages/guides/SiblingshipDNATestingExplained';
import AvuncularDNATestingExplained from './pages/guides/AvuncularDNATestingExplained';
import DNATestingAfterDeath from './pages/guides/DNATestingAfterDeath';
import SingleProfileDNATesting from './pages/guides/SingleProfileDNATesting';
import ImmigrationDNATestingDenver from './pages/mile-high-dna-corner/ImmigrationDNATestingDenver';
import PrenatalPaternityTestingDenver from './pages/mile-high-dna-corner/PrenatalPaternityTestingDenver';
import PeaceOfMindFathersStory from './pages/mile-high-dna-corner/WhenPeaceOfMindBecomesLifeChanging';
import WhenDNATellsTheTruth from './pages/mile-high-dna-corner/WhenDNATellsTheTruth';
import DNATestNearMeDenver from './pages/mile-high-dna-corner/DNATestNearMeDenver';

// Location pages
import LocationsIndex from './pages/locations/index';
import Denver from './pages/locations/denver';
import Aurora from './pages/locations/aurora';
import Lakewood from './pages/locations/lakewood';
import Littleton from './pages/locations/littleton';
import Centennial from './pages/locations/centennial';
import Englewood from './pages/locations/englewood';
import Arvada from './pages/locations/arvada';
import Westminster from './pages/locations/westminster';
import Thornton from './pages/locations/thornton';
import Boulder from './pages/locations/boulder';
import Longmont from './pages/locations/longmont';
import FortCollins from './pages/locations/fort-collins';
import Loveland from './pages/locations/loveland';
import Greeley from './pages/locations/greeley';
import ColoradoSprings from './pages/locations/colorado-springs';
import Pueblo from './pages/locations/pueblo';


// Spanish imports
import HomePageEs from './pages/es/HomePageEs';
import AboutUsEs from './pages/es/AboutUsEs';
import LegalPaternityTestsEs from './pages/es/LegalPaternityTestsEs';
import PeaceOfMindPaternityTestsEs from './pages/es/PeaceOfMindPaternityTestsEs';
import ImmigrationDNATestsEs from './pages/es/ImmigrationDNATestsEs';
import GrandparentageTestsEs from './pages/es/GrandparentageTestsEs';
import SiblingshipEs from './pages/es/SiblingshipEs';
import AppointmentsEs from './pages/es/AppointmentsEs';
import FAQEs from './pages/es/FAQEs';
import GetResultsEs from './pages/es/GetResultsEs';
import ResetPasswordEs from './pages/es/ResetPasswordEs';
import MyResultsEs from './pages/es/MyResultsEs';
import MyResultsPageEs from './pages/es/MyResultsPageEs';
import BookAppointmentEs from './pages/es/BookAppointmentEs';
import AABBAccreditationEs from './pages/es/AABBAccreditationEs';
import Cancel from './pages/Cancel';
import Success from './pages/Success';
import PrenatalEs from './pages/es/PrenatalEs';
import TiendaCollection from './pages/es/tienda/TiendaCollection';
import ProductPageEs from './pages/es/tienda/ProductPageEs';

function AppLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const isSpanish = location.pathname.startsWith('/es');
  const isKiosk = location.pathname.startsWith('/kiosk');
  const isAdminArea = isKiosk || /^(\/es)?\/admin(\/|$)/.test(location.pathname);

  useEffect(() => {
    if (sessionStorage.getItem('kioskLock') !== '1') return;
    if (location.pathname === '/kiosk/consent/sign') return;
    navigate('/kiosk/consent/sign', { replace: true });
  }, [location.pathname, navigate]);

  return (
    <>
      <div className="min-h-screen flex flex-col">
        {!isAdminArea && (isSpanish ? <TopNavigationEs /> : <TopNavigation />)}
        {!isAdminArea && (isSpanish ? <NavigationEs /> : <Navigation />)}

        <main className="flex-grow">
          {!isAdminArea && <GTMPageView />}
          <ScrollToTop />
          <RecoveryRedirect />
          {!isAdminArea && <CalendlyGlobalTracking />}
          <Routes>
            {/* English Routes */}
            <Route path="/" element={<Home />} />
            <Route path="/about" element={<AboutUs />} />
            <Route path="/why-choose-us" element={<WhyChooseUsPage />} />
            <Route path="/legal-paternity-tests" element={<LegalPaternityTests />} />
            <Route path="/peace-of-mind-paternity-tests" element={<PeaceOfMindPaternityTests />} />
            <Route path="/immigration-dna-tests" element={<ImmigrationDNATests />} />
            <Route path="/grandparentage-dna-tests" element={<GrandparentagePage />} />
            <Route path="/siblingship-dna-tests" element={<Siblingship />} />
            <Route path="/prenatal-dna-test" element={<Prenatal />} />
  
            <Route path="/appointments" element={<Appointments />} />
            <Route path="/faq" element={<FAQ />} />
            <Route path="/privacy" element={<PrivacyPolicy />} />
            <Route path="/get-results" element={<GetResults />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/admin" element={<AdminRoute><Navigate to="/admin/customers" replace /></AdminRoute>} />
            <Route path="/admin/customers" element={<AdminRoute><CustomerListPage /></AdminRoute>} />
            <Route path="/admin/customers/:id" element={<AdminRoute><CustomerProfilePage /></AdminRoute>} />
            <Route path="/admin/customers/:id/consent" element={<AdminRoute><ConsentEntry /></AdminRoute>} />
            <Route path="/kiosk/consent" element={<AdminRoute><KioskHome /></AdminRoute>} />
            <Route path="/kiosk/consent/sign" element={<KioskFlow />} />
            <Route path="/admin/results" element={<AdminRoute><ResultsUploadPage /></AdminRoute>} />
            <Route path="/admin/email-imports" element={<AdminRoute><EmailImportPage /></AdminRoute>} />
            <Route path="/admin-dashboard" element={<AdminRoute><Navigate to="/admin/customers" replace /></AdminRoute>} />
            <Route path="/admin-uploader" element={<AdminRoute><Navigate to="/admin/results" replace /></AdminRoute>} />
            <Route path="/my-results" element={<MyResults />} />
            <Route path="/my-results-page" element={<MyResultsPage />} />
            <Route path="/book-appointment" element={<Navigate to="/appointments" replace />} />
            <Route path="/aabb-accreditation" element={<Navigate to="/partner-laboratory-denver" replace />} />
            <Route path="/aabb-accredited-dna-testing-denver" element={<Navigate to="/partner-laboratory-denver" replace />} />
            <Route path="/partner-with-aabb-accredited-laboratory-denver" element={<Navigate to="/partner-laboratory-denver" replace />} />
            <Route path="/partner-laboratories-denver" element={<Navigate to="/partner-laboratory-denver" replace />} />
            <Route path="/partner-laboratory-denver" element={<AABBAccreditedDNATestingDenver />} />
            <Route path="/cancel" element={<Cancel />} />
            <Route path="/success" element={<Success />} />
            <Route path="/appointment-form" element={<AppointmentFormPage />} />
            <Route path="/appointment-wizard" element={<AppointmentWizard />} />
            <Route path="/test-admin" element={<Navigate to="/admin/customers" replace />} />
            <Route path="/dna-testing-denver" element={<DNATestingDenverPage />} />
            <Route path="/dna-testing-colorado" element={<DNATestingColorado />} />
            <Route path="/paternity-test-colorado" element={<PaternityTestColorado />} />
            <Route path="/services" element={<Services />} />
            <Route path="/services/legal-paternity-testing" element={<LegalPaternityTesting />} />
            <Route path="/services/non-legal-paternity-testing" element={<NonLegalPaternityTesting />} />
            <Route path="/services/immigration-dna-testing" element={<ImmigrationDNATesting />} />
            <Route path="/services/prenatal-paternity-testing" element={<PrenatalPaternityTesting />} />
            <Route path="/services/siblingship-testing" element={<SiblingshipTesting />} />
            <Route path="/services/grandparentage-testing" element={<GrandparentageTesting />} />
            <Route path="/services/discreet-dna-testing" element={<DiscreetDNATestingService />} />
            <Route path="/services/avuncular-dna-testing" element={<AvuncularDNATesting />} />
            <Route path="/services/forensic-dna-analysis" element={<ForensicDNAAnalysisService />} />
            <Route path="/services/infidelity-dna-testing" element={<InfidelityDNATesting />} />
            <Route path="/services/gender-reveal-dna-testing" element={<GenderRevealDNATesting />} />
            <Route path="/services/twin-zygosity-testing" element={<TwinZygosityTesting />} />
            <Route path="/services/y-str-dna-testing" element={<YStrDNATesting />} />
            <Route path="/services/mtdna-testing" element={<MtdnaTesting />} />
            <Route path="/services/lifestyle-ancestry-dna-testing" element={<LifestyleAncestryDNATesting />} />
            <Route path="/services/healthy-weight-dna-test" element={<HealthyWeightDNATest />} />
            <Route path="/services/gps-origins-dna-test" element={<GpsOriginsDNATest />} />
            <Route path="/services/at-home-dna-kits" element={<AtHomeDNAKits />} />
            <Route path="/services/postmortem-paternity-testing" element={<PostmortemPaternityTesting />} />
            <Route path="/services/single-dna-profile" element={<SingleDNAProfile />} />

            {/* Guide Pages */}
            <Route path="/guides" element={<GuidesIndex />} />
            <Route path="/guides/dna-testing-denver" element={<DNATestingDenverGuide />} />
            <Route path="/guides/prenatal-dna-test-cost" element={<PrenatalDNATestCostGuide />} />
            <Route path="/guides/legal-dna-test-cost" element={<LegalDNATestCostGuide />} />
            <Route path="/guides/non-legal-dna-test-cost" element={<NonLegalDNATestCostGuide />} />
            <Route path="/guides/how-dna-testing-works" element={<HowDNATestingWorks />} />
            <Route path="/guides/how-accurate-is-dna-testing" element={<HowAccurateIsDNATesting />} />
            <Route path="/guides/how-long-does-dna-testing-take" element={<HowLongDoesDNATestingTake />} />
            <Route path="/guides/dna-testing-results-explained" element={<DNATestingResultsExplained />} />
            <Route path="/guides/how-to-prepare-for-a-dna-test" element={<HowToPrepareForADNATest />} />
            <Route path="/guides/court-admissible-dna-testing" element={<CourtAdmissibleDNATesting />} />
            <Route path="/guides/chain-of-custody-dna-testing" element={<ChainOfCustodyDNATesting />} />
            <Route path="/guides/dna-test-for-court" element={<DNATestForCourt />} />
            <Route path="/guides/dna-test-for-child-custody" element={<DNATestForChildCustody />} />
            <Route path="/guides/dna-test-without-the-father" element={<DNATestWithoutTheFather />} />
            <Route path="/guides/dna-test-while-pregnant" element={<DNATestWhilePregnant />} />
            <Route path="/guides/prenatal-paternity-test-accuracy" element={<PrenatalPaternityTestAccuracy />} />
            <Route path="/guides/prenatal-paternity-test-safety" element={<PrenatalPaternityTestSafety />} />
            <Route path="/guides/prenatal-dna-test-timeline" element={<PrenatalDNATestTimeline />} />
            <Route path="/guides/prenatal-dna-test-cost-breakdown" element={<PrenatalDNATestCostBreakdown />} />
            <Route path="/guides/immigration-dna-testing-process" element={<ImmigrationDNATestingProcess />} />
            <Route path="/guides/uscis-dna-testing" element={<USCISDNATesting />} />
            <Route path="/guides/aabb-labs-for-immigration" element={<Navigate to="/guides/accredited-laboratories-immigration-dna-testing" replace />} />
            <Route path="/guides/accredited-laboratories-immigration-dna-testing" element={<AABBLabsForImmigration />} />
            <Route path="/guides/embassy-dna-testing" element={<EmbassyDNATesting />} />
            <Route path="/guides/immigration-dna-test-timeline" element={<ImmigrationDNATestTimeline />} />
            <Route path="/guides/grandparent-dna-testing-explained" element={<GrandparentDNATestingExplained />} />
            <Route path="/guides/siblingship-dna-testing-explained" element={<SiblingshipDNATestingExplained />} />
            <Route path="/guides/avuncular-dna-testing-explained" element={<AvuncularDNATestingExplained />} />
            <Route path="/guides/dna-testing-after-death" element={<DNATestingAfterDeath />} />
            <Route path="/guides/single-profile-dna-testing" element={<SingleProfileDNATesting />} />

            <Route path="/discreet-dna-testing" element={<DiscreetDNATesting />} />
            <Route path="/forensic-dna-analysis" element={<ForensicDNAAnalysis />} />
            <Route path="/checkout-domestic" element={<CheckoutDomestic />} />
            <Route path="/checkout-international" element={<CheckoutInternational />} />
            <Route path="/shop" element={<ShopCollection />} />
            <Route path="/shop/product/:productKey" element={<ProductPage />} />
            <Route path="/shop/paternity-dna-test" element={<PaternityDNATest />} />
            <Route path="/shop/grandparent-dna-test" element={<GrandparentDNATest />} />
            <Route path="/shop/grandparent-dna-test/:productSlug" element={<GrandparentProductPage />} />
            <Route path="/shop/sibling-dna-test" element={<SiblingDNATest />} />
            <Route path="/shop/sibling-dna-test/:productSlug" element={<SiblingProductPage />} />
            <Route path="/shop/discreet-dna-test" element={<DiscreetDNATest />} />
            <Route path="/shop/discreet-dna-test/:productSlug" element={<DiscreetProductPage />} />
            <Route path="/shop/at-home-paternity-test" element={<AtHomePaternityTest />} />
            <Route path="/shop/at-home-paternity-test-multiple-children" element={<AtHomePaternityTestMultipleChildren />} />
            <Route path="/shop/peace-of-mind-dna-test" element={<PeaceOfMindDNATestProduct />} />
            <Route path="/shop/multi-location-paternity-dna-test" element={<MultiLocationPaternityDNATest />} />
            <Route path="/shop/fast-track-results-upgrade" element={<FastTrackResultsUpgrade />} />
            <Route path="/products/peace-of-mind-dna-kit" element={<Navigate to="/shop/at-home-paternity-test" replace />} />
            <Route path="/confirmation" element={<Confirmation />} />
            <Route path="/family-relationship-dna" element={<FamilyRelationshipDNA />} />
            <Route path="/mile-high-dna-corner" element={<MileHighDNACorner />} />
            <Route path="/mile-high-dna-corner/prenatal-dna-cost-guide" element={<PrenatalDNAGuide />} />
            <Route path="/mile-high-dna-corner/how-much-does-a-prenatal-dna-test-cost" element={<PrenatalDNACost />} />
            <Route path="/guides/paternity-test-guide" element={<DNATestingTypes />} />
            <Route path="/dna-testing-types" element={<Navigate to="/guides/paternity-test-guide" replace />} />

            {/* Mile High DNA Corner Pages */}
            <Route path="/mile-high-dna-corner/legal-vs-non-legal-dna-test" element={<LegalVsNonLegal />} />
            <Route path="/mile-high-dna-corner/how-reliable-and-accurate-are-home-dna-tests" element={<HomeDNATestAccuracy />} />
            <Route path="/mile-high-dna-corner/family-relationship-dna-testing-denver" element={<AnswersMatterMost />} />
            <Route path="/mile-high-dna-corner/what-to-expect-non-invasive-prenatal-dna-test-denver" element={<WhatToExpectNIPP />} />
            <Route path="/mile-high-dna-corner/best-at-home-paternity-dna-kit-denver" element={<BestAtHomePaternityDNAKit />} />
            <Route path="/mile-high-dna-corner/why-bilingual-dna-testing-matters-denver" element={<BilingualDNATestingDenver />} />
            <Route path="/mile-high-dna-corner/legal-dna-cost-guide" element={<LegalDNACostGuide />} />
            <Route path="/mile-high-dna-corner/non-legal-dna-cost-guide" element={<NonLegalDNACostGuide />} />
            <Route path="/mile-high-dna-corner/immigration-dna-testing-denver" element={<ImmigrationDNATestingDenver />} />
            <Route path="/mile-high-dna-corner/prenatal-paternity-testing-denver" element={<PrenatalPaternityTestingDenver />} />
            <Route path="/mile-high-dna-corner/peace-of-mind-paternity-testing-denver" element={<PeaceOfMindFathersStory />} />
            <Route path="/mile-high-dna-corner/when-dna-tells-the-truth-paternity-testing-denver" element={<WhenDNATellsTheTruth />} />
            <Route path="/mile-high-dna-corner/dna-test-near-me-denver" element={<DNATestNearMeDenver />} />

            {/* Location Pages */}
            <Route path="/locations" element={<LocationsIndex />} />
            <Route path="/locations/denver" element={<Denver />} />
            <Route path="/locations/aurora" element={<Aurora />} />
            <Route path="/locations/lakewood" element={<Lakewood />} />
            <Route path="/locations/littleton" element={<Littleton />} />
            <Route path="/locations/centennial" element={<Centennial />} />
            <Route path="/locations/englewood" element={<Englewood />} />
            <Route path="/locations/arvada" element={<Arvada />} />
            <Route path="/locations/westminster" element={<Westminster />} />
            <Route path="/locations/thornton" element={<Thornton />} />
            <Route path="/locations/boulder" element={<Boulder />} />
            <Route path="/locations/longmont" element={<Longmont />} />
            <Route path="/locations/fort-collins" element={<FortCollins />} />
            <Route path="/locations/loveland" element={<Loveland />} />
            <Route path="/locations/greeley" element={<Greeley />} />
            <Route path="/locations/colorado-springs" element={<ColoradoSprings />} />
            <Route path="/locations/pueblo" element={<Pueblo />} />
  
            {/* 404 */}
            <Route path="*" element={<NotFound />} />
  
            {/* Spanish Routes */}
            <Route path="/es" element={<HomePageEs />} />
            <Route path="/es/sobre-nosotros" element={<AboutUsEs />} />
            <Route path="/es/prueba-de-paternidad-legal" element={<LegalPaternityTestsEs />} />
            <Route path="/es/prueba-paternidad-tranquilidad" element={<PeaceOfMindPaternityTestsEs />} />
            <Route path="/es/prueba-de-inmigracion" element={<ImmigrationDNATestsEs />} />
            <Route path="/es/prueba-de-abuelidad" element={<GrandparentageTestsEs />} />
            <Route path="/es/prueba-de-hermanos" element={<SiblingshipEs />} />
            <Route path="/es/programar-cita" element={<AppointmentsEs />} />
            <Route path="/es/preguntas-frecuentes" element={<FAQEs />} />
            <Route path="/es/consultar-resultados" element={<GetResultsEs />} />
            <Route path="/es/restablecer-contrasena" element={<ResetPasswordEs />} />
            <Route path="/es/admin" element={<AdminRoute><Navigate to="/es/admin/customers" replace /></AdminRoute>} />
            <Route path="/es/admin/customers" element={<AdminRoute><CustomerListPage /></AdminRoute>} />
            <Route path="/es/admin/customers/:id" element={<AdminRoute><CustomerProfilePage /></AdminRoute>} />
            <Route path="/es/admin/customers/:id/consent" element={<AdminRoute><ConsentEntry /></AdminRoute>} />
            <Route path="/es/admin/results" element={<AdminRoute><ResultsUploadPage /></AdminRoute>} />
            <Route path="/es/admin/email-imports" element={<AdminRoute><EmailImportPage /></AdminRoute>} />
            <Route path="/es/admin-uploader" element={<AdminRoute><Navigate to="/es/admin/results" replace /></AdminRoute>} />
            <Route path="/es/mis-resultados" element={<MyResultsEs />} />
            <Route path="/es/pagina-de-resultados" element={<MyResultsPageEs />} />
            <Route path="/es/reservar-cita" element={<BookAppointmentEs />} />
            <Route path="/es/aabb-accreditation" element={<Navigate to="/es/laboratorio-asociado-denver" replace />} />
            <Route path="/es/partner-with-aabb-accredited-laboratory-denver" element={<Navigate to="/es/laboratorio-asociado-denver" replace />} />
            <Route path="/es/asociacion-con-laboratorio-acreditado-por-aabb-denver" element={<Navigate to="/es/laboratorio-asociado-denver" replace />} />
            <Route path="/es/laboratorios-asociados-denver" element={<Navigate to="/es/laboratorio-asociado-denver" replace />} />
            <Route path="/es/laboratorio-asociado-denver" element={<AABBAccreditationEs />} />
            <Route path="/es/prueba-de-paternidad-prenatal" element={<PrenatalEs />} />
            <Route path="/es/tienda" element={<TiendaCollection />} />
            <Route path="/es/tienda/producto/:productKey" element={<ProductPageEs />} />
          </Routes>

        </main>

      </div>
    </>
  );
  
}

function App() {
  return (
    <Router future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AppLayout />
    </Router>
    
  );
}

export default App;
