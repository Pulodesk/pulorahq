"use client"

import type React from "react"
import { useState, useEffect, useRef, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { Send, User, MapPin } from "lucide-react"
import { joinGroup, getWeekendGetawayGroups, createWeekendGetawayGroup } from "@/api/groups"
import { updateUser, getUserByEmail, type UserData } from "@/api/users"
import { createBooking } from "@/api/bookings"
import { trackEvent, trackUserProperties, trackUserId } from "@/lib/firebase"
import { validateEmail, validatePhone, sanitizeHtml, RateLimiter } from "@/lib/validation"
import {
  collection as firestoreCollection,
  addDoc as firestoreAddDoc,
  serverTimestamp as firestoreServerTimestamp,
} from "firebase/firestore"
import { db } from "@/lib/firebase"

interface Message {
  id: string
  text: string
  html?: string // Add HTML support for rich messages
  isUser: boolean
  timestamp: Date
  packages?: PackageOption[]
  assistants?: Assistant[]
  regions?: RegionOption[]
  places?: PlaceOption[]
  groupOptions?: GroupOption[]
  multiSelect?: boolean
  maxSelections?: number
}

interface PackageOption {
  id: string
  name: string
  price: string
  description?: string
}

interface RegionOption {
  id: string
  name: string
}

interface PlaceOption {
  id: string
  name: string
  type: string
  region: string
}

interface GroupOption {
  id?: string
  name: string
  currentMembers?: number
  maxMembers?: number
  tourMates?: string[]
  region?: string
  createdAt?: Date
  createdBy?: string
  // Weekend getaway specific fields
  groupType?: "weekend-getaway"
  groupNumber?: number // 1 or 2 for monthly groups
  month?: string // Format: "YYYY-MM" for tracking monthly groups
  isActive?: boolean // Whether the group is still accepting members
}

interface Assistant {
  id: string
  name: string
  specialty: string
  bio: string
}

interface MessageOptions {
  packages?: PackageOption[]
  assistants?: Assistant[]
  regions?: RegionOption[]
  places?: PlaceOption[]
  groupOptions?: GroupOption[]
  multiSelect?: boolean
  maxSelections?: number
  html?: string
}

type CustomerData = Partial<UserData>

interface BookingRequestData {
  user?: {
    name?: string
    email?: string
    phone?: string
  }
  package?: PackageOption
  region?: string
  places?: string[]
  itinerary?: string
  workplaceAddress?: string
  groupType?: string
  groupMembers?: string
  selectedGroup?: GroupOption
  assistant?: Assistant
  whatsappMessage?: string
  whatsappUrl?: string
  timestamp?: string
}

// Helper to save full booking request to Firestore
async function saveBookingRequestToFirestore(data: BookingRequestData) {
  try {
    // Remove undefined fields
    const cleanData = Object.fromEntries(Object.entries(data).filter(([_, value]) => value !== undefined))
    await firestoreAddDoc(firestoreCollection(db, "bookingRequests"), {
      ...cleanData,
      createdAt: firestoreServerTimestamp(),
    })
  } catch (error) {
    console.error("Error saving booking request to Firestore:", error)
  }
}

const ChatBot = () => {
  const [messages, setMessages] = useState<Message[]>([])
  const [currentInput, setCurrentInput] = useState("")
  const [currentFlow, setCurrentFlow] = useState("foundation")
  const [currentStep, setCurrentStep] = useState("welcome")
  const [customerData, setCustomerData] = useState<CustomerData>({})
  const [isTyping, setIsTyping] = useState(false)
  const [selectedPlaces, setSelectedPlaces] = useState<string[]>([])
  const [validationError, setValidationError] = useState<string>("")
  const [rateLimiter] = useState(() => new RateLimiter(10, 60000)) // 10 attempts per minute
  const [weekendGroups, setWeekendGroups] = useState<GroupOption[]>([])
  const messagesEndRef = useRef<HTMLDivElement>(null)

  // Generate unique message IDs
  const generateMessageId = () => {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
  }

  const addBotMessage = useCallback((text: string, options?: MessageOptions) => {
    setIsTyping(true)
    setTimeout(() => {
      setIsTyping(false)
      const newMessage: Message = {
        id: generateMessageId(),
        text,
        isUser: false,
        timestamp: new Date(),
        ...options,
      }
      setMessages((prev) => [...prev, newMessage])
    }, 1200)
  }, [])

  // Initialize chat on component mount
  useEffect(() => {
    // Track page view and chat start
    trackEvent("page_view", {
      page_title: "Pulora Travel Chatbot",
      page_location: window.location.href,
    })

    trackEvent("chat_start", {
      timestamp: new Date().toISOString(),
    })

    // Add welcome message when component mounts
    const timer = setTimeout(() => {
      addBotMessage(
        "Hi there! I'm Pulora, your personal travel assistant from Pulo. Let's help you book an unforgettable experience. What's your name?",
      )
    }, 100)

    return () => clearTimeout(timer)
  }, [addBotMessage])

  // Package options as specified
  const packages: PackageOption[] = [
    {
      id: "lagos-24h",
      name: "Experience Lagos in 24 Hours",
      price: "₦100,000",
    },
    {
      id: "personal-assistant",
      name: "Personal Travel Assistant (24H+)",
      price: "₦100,000/day",
    },
    {
      id: "worker-package",
      name: "9 to 5 Worker Package (Monthly)",
      price: "₦100,000/month",
    },
    {
      id: "weekend-getaway",
      name: "Weekend Getaway (family and friends)",
      price: "",
    },
  ]

  // Lagos regions for Experience Lagos in 24 Hours
  const regions: RegionOption[] = [
    { id: "mainland", name: "Mainland" },
    { id: "island", name: "Island (VI & Ikoyi)" },
    { id: "lekki", name: "Lekki & Sub-mainland" },
    { id: "badagry", name: "Badagry & Outskirts" },
  ]

  // Generate places from guidebook data
  const generatePlacesFromGuide = (): PlaceOption[] => {
    const allPlaces: PlaceOption[] = []

    // Mainland locations
    const mainlandPlaces = [
      "Ikeja City Mall",
      "Kalakuta Museum",
      "Ndubuisi Kanu Park",
      "Orchid Bistro",
      "Jaekel House",
      "New Afrika Shrine",
      "Ofadaboy",
      "The Yellow Chilli (Ikeja)",
      "Surulere Mall",
      "Atlas Cove Beach",
      "Art 4 Fun NG",
      "Ziggie's Paintball Arena",
      "National Railway Museum",
      "Railway Heritage Trails",
    ]

    // Island (VI & Ikoyi) locations
    const islandPlaces = [
      "Silverbird Galleria",
      "Escape Room 33",
      "GET Arena",
      "Landmark Beach",
      "Muri Okunola Park",
      "Hard Rock Café",
      "Jazzhole",
      "Danfo Bistro",
      "Freedom Park",
      "Shiro",
      "Ogirikan/Rele Galleries",
      "Bature Brewery",
      "RSVP",
      "National Museum Lagos",
    ]

    // Lekki & Sub-mainland locations
    const lekkiPlaces = [
      "Lekki Conservation Centre",
      "Nike Art Gallery",
      "Elegushi Beach",
      "Omu Resort",
      "La Campagne Tropicana",
      "Dreamworld Africana",
      "Upbeat Lagos",
      "Foodies",
      "Bungalow",
      "Gameland",
      "Boat Cruise",
      "John Randle Centre",
      "Foodie Naija",
      "Lennox Mall",
    ]

    // Badagry & Outskirts locations
    const badagryPlaces = ["Badagry Slave Museum", "First Storey Building in Nigeria", "La Campagne Tropicana"]

    // Add mainland places
    mainlandPlaces.forEach((place, index) => {
      allPlaces.push({
        id: `mainland-${index}`,
        name: place,
        type: "attraction",
        region: "mainland",
      })
    })

    // Add island places
    islandPlaces.forEach((place, index) => {
      allPlaces.push({
        id: `island-${index}`,
        name: place,
        type: "attraction",
        region: "island",
      })
    })

    // Add lekki places
    lekkiPlaces.forEach((place, index) => {
      allPlaces.push({
        id: `lekki-${index}`,
        name: place,
        type: "attraction",
        region: "lekki",
      })
    })

    // Add badagry places
    badagryPlaces.forEach((place, index) => {
      allPlaces.push({
        id: `badagry-${index}`,
        name: place,
        type: "attraction",
        region: "badagry",
      })
    })

    return allPlaces
  }

  const places: PlaceOption[] = generatePlacesFromGuide()

  // Weekend getaway groups are now fetched from the database
  // No static groups needed

  // Available assistants with bios
  const assistants: Assistant[] = [
    {
      id: "pulo-assistant-1",
      name: "Pulo Assistant 1",
      specialty: "General Travel Specialist",
      bio: "Experienced travel assistant ready to help you plan the perfect Lagos experience.",
    },
    {
      id: "ayomide",
      name: "Ayomide",
      specialty: "Cultural & Local Expert",
      bio: "Deep knowledge of Lagos culture and local experiences. Perfect for authentic travel planning.",
    },
    {
      id: "pulo-assistant-2",
      name: "Pulo Assistant 2",
      specialty: "Adventure & Recreation Guide",
      bio: "Specializes in outdoor activities and recreational spots across Lagos.",
    },
    {
      id: "pulo-assistant-3",
      name: "Pulo Assistant 3",
      specialty: "Business & Corporate Travel",
      bio: "Expert in corporate travel logistics and executive bookings.",
    },
    {
      id: "pulo-assistant-4",
      name: "Pulo Assistant 4",
      specialty: "Group Travel Coordinator",
      bio: "Specializes in group dynamics and ensuring amazing shared experiences.",
    },
    {
      id: "victor",
      name: "Victor",
      specialty: "Luxury & Premium Travel",
      bio: "Premium travel specialist with expertise in high-end experiences and exclusive locations.",
    },
    {
      id: "king",
      name: "King",
      specialty: "Entertainment & Nightlife Guide",
      bio: "Expert in Lagos nightlife, entertainment venues, and vibrant social experiences.",
    },
    {
      id: "xavier",
      name: "Xavier",
      specialty: "Food & Culinary Expert",
      bio: "Culinary specialist who knows the best restaurants, street food, and dining experiences in Lagos.",
    },
  ]

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  const addUserMessage = (text: string) => {
    const newMessage: Message = {
      id: generateMessageId(),
      text,
      isUser: true,
      timestamp: new Date(),
    }
    setMessages((prev) => [...prev, newMessage])
  }

  const handleInputSubmit = (e: React.FormEvent) => {
    e.preventDefault()

    // Special handling for place selection - allow submission without text
    if (currentStep === "place-selection") {
      processUserInput("continue")
      return
    }

    // For other steps, require input text
    if (currentInput.trim()) {
      addUserMessage(currentInput)
      processUserInput(currentInput)
      setCurrentInput("")
    }
  }

  const processUserInput = async (input: string) => {
    if (currentStep === "user-type-selection") {
      if (input.toLowerCase().includes("returning") || input.toLowerCase().includes("yes")) {
        addUserMessage(input)
        addBotMessage("Welcome back! Would you like to:", {
          packages: [
            { id: "rebook-previous", name: "🔄 Rebook a previous trip", price: "" },
            { id: "new-booking", name: "✨ Start a brand new booking", price: "" },
          ],
        })
        setCurrentStep("returning-user-choice")
      } else {
        addUserMessage(input)
        addBotMessage(
          "🎉 You're in luck — the first 100 signups get a 20% discount off all packages! Let's get started.",
        )
        setTimeout(() => {
          addBotMessage("What's your name?")
          setCurrentStep("welcome")
        }, 1500)
      }
    } else if (currentStep === "rebook-selection") {
      // Find the last bot message with packages to match the input
      const lastBotMsgWithPackages = [...messages].reverse().find((m) => m.packages && !m.isUser)
      let matchedOption: PackageOption | undefined = undefined
      if (lastBotMsgWithPackages && lastBotMsgWithPackages.packages) {
        matchedOption = lastBotMsgWithPackages.packages.find(
          (pkg: PackageOption) =>
            input.toLowerCase().includes(pkg.id) || input.toLowerCase().includes(pkg.name.toLowerCase()),
        )
      }
      if (matchedOption) {
        handleRebookSelection(matchedOption)
      } else {
        // fallback: use a default PackageOption object
        handleRebookSelection({ id: "unknown", name: input, price: "" })
      }
    } else if (currentStep === "welcome") {
      setCustomerData((prev) => ({ ...prev, name: input }))

      // Track name input
      trackEvent("user_name_entered", {
        step: "welcome",
        has_name: !!input,
      })

      addBotMessage("Nice to meet you, " + input + "! What's the best email address to reach you?")
      setCurrentStep("email")
    } else if (currentStep === "email") {
      const emailValidation = validateEmail(input)
      if (!emailValidation.isValid) {
        setValidationError(emailValidation.error || "Invalid email address")
        addBotMessage(emailValidation.error || "Please enter a valid email address.")
        return
      }
      const sanitizedEmail = sanitizeHtml(emailValidation.value!)
      setCustomerData((prev) => ({ ...prev, email: sanitizedEmail }))

      // Track email input
      trackEvent("user_email_entered", {
        step: "email",
        email_domain: sanitizedEmail.split("@")[1] || "unknown",
      })

      // Set user ID for tracking
      trackUserId(sanitizedEmail)

      // Check if user exists
      try {
        const existingUser = await getUserByEmail(sanitizedEmail)
        console.log("Existing user check:", existingUser)
        if (existingUser && existingUser.name) {
          // User exists, welcome them back and pre-fill data
          setCustomerData((prev) => ({
            ...prev,
            name: existingUser.name,
            phone: existingUser.phone,
            selectedPackage: existingUser.selectedPackage,
            selectedAssistant: existingUser.selectedAssistant,
            selectedRegion: existingUser.selectedRegion,
            selectedPlaces: existingUser.selectedPlaces,
            workplaceAddress: existingUser.workplaceAddress,
          }))
          // Track returning user
          trackEvent("returning_user_identified", {
            user_name: existingUser.name,
            previous_packages: existingUser.selectedPackage?.name || "none",
          })
          addBotMessage(
            `Welcome back, ${existingUser.name}! I see you've used our service before. Would you like to:`,
            {
              packages: [
                { id: "rebook-previous", name: "🔄 Rebook a previous trip", price: "" },
                { id: "new-booking", name: "✨ Start a brand new booking", price: "" },
              ],
            },
          )
          setCurrentStep("returning-user-choice")
        } else {
          addBotMessage("Thanks! Could you also share your phone number?")
          setCurrentStep("phone")
        }
      } catch (error) {
        console.error("Error checking user:", error)
        addBotMessage("Thanks! Could you also share your phone number?")
        setCurrentStep("phone")
      }
    } else if (currentStep === "returning-user-choice") {
      // Find the last bot message with packages to match the input
      const lastBotMsgWithPackages = [...messages].reverse().find((m) => m.packages && !m.isUser)
      let matchedOption: PackageOption | undefined = undefined
      if (lastBotMsgWithPackages && lastBotMsgWithPackages.packages) {
        matchedOption = lastBotMsgWithPackages.packages.find(
          (pkg: PackageOption) =>
            input.toLowerCase().includes(pkg.id) || input.toLowerCase().includes(pkg.name.toLowerCase()),
        )
      }
      if (matchedOption) {
        handleReturningUserChoice(matchedOption)
      } else {
        // fallback: use a default PackageOption object
        handleReturningUserChoice({ id: "unknown", name: input, price: "" })
      }
    } else if (currentStep === "phone") {
      try {
        const phoneValidation = validatePhone(input)
        if (!phoneValidation.isValid) {
          setValidationError(phoneValidation.error || "Invalid phone number")
          addBotMessage(phoneValidation.error || "Please enter a valid phone number.")
          return
        }
        const sanitizedPhone = sanitizeHtml(phoneValidation.value!)

        // Track phone input
        trackEvent("user_phone_entered", {
          step: "phone",
          phone_country: sanitizedPhone.startsWith("+234") ? "Nigeria" : "Other",
        })

        // Update user with phone number and ensure we have all basic info
        if (customerData.email) {
          const userUpdateData = {
            name: customerData.name!,
            phone: sanitizedPhone,
          }
          const cleanUserUpdateData = Object.fromEntries(
            Object.entries(userUpdateData).filter(([_, value]) => value !== undefined),
          )
          await updateUser(customerData.email, cleanUserUpdateData)
        }
        setCustomerData((prev) => ({ ...prev, phone: sanitizedPhone }))

        // Track user properties
        trackUserProperties({
          user_name: customerData.name,
          user_email: customerData.email,
          user_phone: sanitizedPhone,
        })

        addBotMessage(`Awesome, ${customerData.name}! Here are our pre-launch packages:`, {
          packages,
        })
        setCurrentStep("package-selection")
      } catch (error) {
        console.error("Error updating user:", error)
        addBotMessage("There was an error saving your information. Please try again.")
        // Log security events for monitoring
        trackEvent("security_error", {
          error: error instanceof Error ? error.message : "Unknown error",
          step: currentStep,
          timestamp: new Date().toISOString(),
        })
      }
    } else if (currentStep === "itinerary") {
      setCustomerData((prev) => ({ ...prev, itinerary: input }))
      setTimeout(() => {
        addBotMessage(`Got it, ${customerData.name}. Thanks! Let's continue.`)
        moveToAssistantSelection()
      }, 1500)
    } else if (currentStep === "workplace") {
      setCustomerData((prev) => ({ ...prev, workplaceAddress: input }))
      setTimeout(() => {
        addBotMessage(`Thanks, ${customerData.name}! Noted. Let's proceed.`)
        moveToAssistantSelection()
      }, 1500)
    } else if (currentStep === "place-selection") {
      // User pressed send to continue with selected places
      if (selectedPlaces.length === 0) {
        addBotMessage("Please select at least one place before continuing.")
        return
      }
      // Don't add user message for the 'continue' action
      handlePlaceSelectionComplete()
    }
  }

  const handleReturningUserChoice = (choice: PackageOption) => {
    addUserMessage(choice.name)

    if (choice.id === "rebook-previous") {
      // Show past bookings for rebooking
      const userData = customerData
      if (userData.selectedPackage) {
        addBotMessage("Here are your past bookings:", {
          packages: [
            {
              id: "rebook-last",
              name: `${userData.selectedPackage.name} - ${userData.selectedRegion || "Previous trip"}`,
              price: userData.selectedPackage.price,
            },
            { id: "new-booking", name: "Go back to start a new one", price: "" },
          ],
        })
        setCurrentStep("rebook-selection")
      } else {
        addBotMessage("I couldn't find your previous booking details. Let's start a fresh booking!")
        setTimeout(() => {
          addBotMessage("What's your name?")
          setCurrentStep("welcome")
        }, 1500)
      }
    } else if (choice.id === "new-booking") {
      // Reset customer data for new booking (keep name and email)
      setCustomerData((prev) => ({
        name: prev.name,
        email: prev.email,
        phone: "",
        selectedPackage: null,
        selectedAssistant: null,
        selectedRegion: "",
        selectedPlaces: [],
        workplaceAddress: "",
      }))
      // For returning users, show normal booking packages (no discount message)
      addBotMessage("Let's start a new booking! Please select a package:", {
        packages,
      })
      setCurrentStep("package-selection")
    }
  }

  const handleRebookSelection = (choice: PackageOption) => {
    addUserMessage(choice.name)

    if (choice.id === "rebook-last") {
      // For returning users rebooking, immediately proceed to assistant selection
      addBotMessage("Perfect! Let's personalize your trip. Please choose a Pulo Assistant:", {
        assistants,
      })
      setCurrentStep("assistant-selection")
    } else if (choice.id === "new-booking") {
      // Reset and start fresh booking
      setCustomerData((prev) => ({
        name: prev.name,
        email: prev.email,
        phone: "",
        selectedPackage: null,
        selectedAssistant: null,
        selectedRegion: "",
        selectedPlaces: [],
        workplaceAddress: "",
      }))

      addBotMessage("🎉 You're in luck — the first 100 signups get a 20% discount off all packages! Let's get started.")
      setTimeout(() => {
        setCurrentStep("welcome")
      }, 1500)
    }
  }

  const handlePackageSelect = async (packageOption: PackageOption) => {
    setCustomerData((prev) => ({ ...prev, selectedPackage: packageOption }))
    addUserMessage(packageOption.name)
    // Track package selection
    trackEvent("package_selected", {
      package_id: packageOption.id,
      package_name: packageOption.name,
      package_price: packageOption.price,
      user_email: customerData.email,
    })

    if (packageOption.id === "lagos-24h") {
      setTimeout(() => {
        addBotMessage(
          "Great choice! Experience Lagos in 24 Hours costs ₦100,000. Which region would you like to explore?",
          {
            regions,
          },
        )
        setCurrentStep("region-selection")
      }, 1000)
    } else if (packageOption.id === "personal-assistant") {
      setTimeout(() => {
        addBotMessage(
          "Excellent choice! Please type your planned itinerary below (locations & activities), and we'll help you handle everything.",
        )
        setCurrentStep("itinerary")
      }, 1000)
    } else if (packageOption.id === "worker-package") {
      setTimeout(() => {
        addBotMessage(
          "Perfect! The 9 to 5 Worker Package costs ₦100,000/month. Please enter your home and work address.",
        )
        setCurrentStep("workplace")
      }, 1000)
    } else if (packageOption.id === "weekend-getaway") {
      setTimeout(() => {
        addBotMessage(
          "Two batches are hosted monthly….checking for available groups for you",
        )
        setCurrentStep("getaway-group-selection")
        handleGetawayGroupSelection()
      }, 1000)
    }
  }

  const handleRegionSelect = (region: RegionOption) => {
    addUserMessage(region.name)
    setCustomerData((prev) => ({ ...prev, selectedRegion: region.id }))

    // Track region selection
    trackEvent("region_selected", {
      region_id: region.id,
      region_name: region.name,
      user_email: customerData.email,
      package_name: customerData.selectedPackage?.name,
    })

    const regionPlaces = places.filter((place) => place.region === region.id)

    setTimeout(() => {
      addBotMessage(
        `Here's a curated list of places in ${region.name}. Please pick 10 places in total, including at least 2 restaurants for breakfast & lunch.`,
        {
          places: regionPlaces,
          multiSelect: true,
          maxSelections: 10,
        },
      )
      setCurrentStep("place-selection")
    }, 1500)
  }

  const handlePlaceSelect = (place: PlaceOption) => {
    const newSelectedPlaces = selectedPlaces.includes(place.id)
      ? selectedPlaces.filter((id) => id !== place.id)
      : [...selectedPlaces, place.id]

    // Track place selection/deselection
    trackEvent("place_interaction", {
      place_id: place.id,
      place_name: place.name,
      place_type: place.type,
      action: selectedPlaces.includes(place.id) ? "deselected" : "selected",
      total_selected: newSelectedPlaces.length,
      user_email: customerData.email,
      region: customerData.selectedRegion,
    })

    setSelectedPlaces(newSelectedPlaces)
  }

  const handlePlaceSelectionComplete = (selectedPlaceIds = selectedPlaces) => {
    const selectedPlaceObjects = selectedPlaceIds.map((id) => places.find((p) => p.id === id)).filter(Boolean)

    const selectedPlaceNames = selectedPlaceObjects.map((place) => place?.name).filter(Boolean)

    // Track places confirmation
    trackEvent("places_confirmed", {
      total_places: selectedPlaceIds.length,
      place_names: selectedPlaceNames,
      place_types: selectedPlaceObjects.map((p) => p?.type).filter(Boolean),
      user_email: customerData.email,
      region: customerData.selectedRegion,
      package_name: customerData.selectedPackage?.name,
    })

    addUserMessage(`Selected ${selectedPlaceIds.length} places: ${selectedPlaceNames.join(", ")}`)
    setCustomerData((prev) => ({ ...prev, selectedPlaces: selectedPlaceNames }))

    setTimeout(() => {
      addBotMessage(`Thanks, ${customerData.name}! You've selected [${selectedPlaceNames.join(", ")}]. Let's move on!`)
      moveToAssistantSelection()
    }, 1500)
  }

  const handleGroupTypeSelect = (groupType: { id?: string; name: string }) => {
    console.log("Group type selected:", groupType.id, groupType.name)
    addUserMessage(groupType.name)
    setCustomerData((prev) => ({ ...prev, groupType: groupType.id }))
    if (groupType.id === "create-group-1" || groupType.id === "create-group-2") {
      console.log("Calling handleGroupCreation for:", groupType.id)
      handleGroupCreation()
    }
  }

  const handleGetawayGroupSelection = async () => {
    try {
      console.log("🔍 Fetching weekend getaway groups...")

      // Fetch global weekend getaway groups
      const weekendGroups = await getWeekendGetawayGroups()
      setWeekendGroups(weekendGroups)

      console.log("📊 Weekend groups found:", weekendGroups.length)
      console.log(
        "📊 Weekend groups data:",
        weekendGroups.map((g) => ({
          id: g.id,
          name: g.name,
          groupNumber: g.groupNumber,
          currentMembers: g.currentMembers,
          maxMembers: g.maxMembers,
        })),
      )

      if (weekendGroups.length === 0) {
        // No groups exist - show create Group 1 option
        addBotMessage("No groups are available yet. You can create the first group!", {
          groupOptions: [{ id: "create-group-1", name: "Create Group 1" }],
        })
        setCurrentStep("group-creation-prompt")
      } else if (weekendGroups.length === 1) {
        // One group exists - show join or create options
        const group1 = weekendGroups[0]
        const groupOptions = []

        if (group1.currentMembers < group1.maxMembers) {
          groupOptions.push({
            id: "join-group-1",
            name: `Join Group 1 (${group1.currentMembers}/${group1.maxMembers} members)`,
          })
        }

        if (weekendGroups.length < 2) {
          groupOptions.push({ id: "create-group-2", name: "Create Group 2" })
        }

        if (groupOptions.length === 0) {
          addBotMessage("Group 1 is full. You can create Group 2!", {
            groupOptions: [{ id: "create-group-2", name: "Create Group 2" }],
          })
        } else {
          addBotMessage("Here are your options:", {
            groupOptions,
          })
        }
        setCurrentStep("group-creation-prompt")
      } else if (weekendGroups.length === 2) {
        // Two groups exist - show join options
        const group1 = weekendGroups[0]
        const group2 = weekendGroups[1]
        const groupOptions = []

        if (group1.currentMembers < group1.maxMembers) {
          groupOptions.push({
            id: "join-group-1",
            name: `Join Group 1 (${group1.currentMembers}/${group1.maxMembers} members)`,
          })
        }

        if (group2.currentMembers < group2.maxMembers) {
          groupOptions.push({
            id: "join-group-2",
            name: `Join Group 2 (${group2.currentMembers}/${group2.maxMembers} members)`,
          })
        }

        if (groupOptions.length === 0) {
          addBotMessage(
            "Both groups are full for this month. Please try another package or wait for next month's groups.",
          )
          setCurrentStep("package-selection")
        } else {
          addBotMessage("Here are your options:", {
            groupOptions,
          })
          setCurrentStep("group-creation-prompt")
        }
      }
    } catch (error) {
      console.error("❌ Error fetching weekend getaway groups:", error)
      addBotMessage("Sorry, there was an error fetching the groups. Please try again.")
    }
  }

  const handleGroupCreation = async () => {
    // For weekend getaway, use global region since groups are global
    const region = "Global"
    const userName = customerData.name || "Anonymous"

    console.log("Creating global weekend getaway group for user:", userName)

    try {
      // Get existing groups to determine group number
      const existingGroups = await getWeekendGetawayGroups()
      const groupNumber = existingGroups.length + 1
      const groupName = `Group ${groupNumber}`

      console.log("Existing groups:", existingGroups.length, "New group number:", groupNumber)

      const groupId = await createWeekendGetawayGroup(region, userName, groupName)

      // Get the created group details
      const weekendGroups = await getWeekendGetawayGroups()
      const createdGroup = weekendGroups.find((g) => g.id === groupId)

      addUserMessage("Create new group")
      setCustomerData((prev) => ({
        ...prev,
        selectedGroup: createdGroup as GroupOption,
      }))

      setTimeout(() => {
        addBotMessage(
          `🎉 You've created ${groupName}! You're the first member. Once your group reaches 16 members, we'll confirm your trip.`,
        )

        // Track group creation
        trackEvent("weekend_getaway_group_created", {
          group_id: groupId,
          group_number: groupNumber,
          region: region,
          user_email: customerData.email,
          user_name: userName,
        })

        moveToAssistantSelection()
      }, 1500)
    } catch (error) {
      console.error("Error creating weekend getaway group:", error)
      if (error instanceof Error && error.message.includes("Maximum 2 groups")) {
        addBotMessage(
          "Sorry, both groups for this month are already created. Please try again next month or choose another package.",
        )
        // Track the error
        trackEvent("weekend_getaway_group_creation_failed", {
          error: error.message,
          region: region,
          user_email: customerData.email,
          reason: "max_groups_reached",
        })
      } else {
        addBotMessage("Sorry, there was an error creating the group. Please try again.")
        // Track the error
        trackEvent("weekend_getaway_group_creation_failed", {
          error: error instanceof Error ? error.message : "Unknown error",
          region: region,
          user_email: customerData.email,
          reason: "general_error",
        })
      }
    }
  }

  const handleGroupSelect = async (groupOption: GroupOption) => {
    try {
      console.log("🎯 Selected group option:", groupOption)

      // The groupOption passed here is already the actual group data from weekendGroups
      // No need to search for it again
      const selectedGroup = groupOption

      if (!selectedGroup) {
        console.error("❌ Selected group is null or undefined")
        addBotMessage("Sorry, there was an error with the group selection. Please try again.")
        return
      }

      console.log("📋 Joining group:", selectedGroup)

      const result = await joinGroup(selectedGroup.id, customerData.name, customerData.email)

      if (result.success) {
        console.log("✅ Successfully joined group:", result.message)
        addBotMessage(result.message)

        // Update the group data in our state
        const updatedGroups = weekendGroups.map((group) =>
          group.id === selectedGroup.id ? result.updatedGroup : group,
        )
        setWeekendGroups(updatedGroups)

        // Move to next step - for weekend getaway, go directly to assistant selection
        setTimeout(() => {
          moveToAssistantSelection()
        }, 1000)
      } else {
        console.error("❌ Failed to join group:", result.message)
        addBotMessage(result.message)
      }
    } catch (error) {
      console.error("❌ Error joining group:", error)
      addBotMessage("Sorry, there was an error joining the group. Please try again.")
    }
  }

  const moveToAssistantSelection = () => {
    setTimeout(() => {
      addBotMessage("Now, please choose your preferred Pulo Assistant to guide you:", {
        assistants,
      })
      setCurrentStep("assistant-selection")
    }, 2000)
  }

  const handleAssistantSelect = async (assistant: Assistant) => {
    setCustomerData((prev) => ({ ...prev, selectedAssistant: assistant }))
    addUserMessage(assistant.name)
    // Track assistant selection
    trackEvent("assistant_selected", {
      assistant_id: assistant.id,
      assistant_name: assistant.name,
      assistant_specialty: assistant.specialty,
      user_email: customerData.email,
      package_name: customerData.selectedPackage?.name,
      region: customerData.selectedPackage?.id === "weekend-getaway" ? "Global" : customerData.selectedRegion,
    })

    try {
      // Save all user data to database before creating booking
      if (customerData.email) {
        // Filter out undefined fields before updating user
        const userUpdateData = {
          name: customerData.name!,
          phone: customerData.phone!,
          selectedPackage: customerData.selectedPackage,
          selectedAssistant: assistant,
          selectedRegion:
            customerData.selectedPackage?.id === "weekend-getaway" ? "Global" : customerData.selectedRegion,
          selectedPlaces: customerData.selectedPlaces,
          itinerary: customerData.itinerary,
          workplaceAddress: customerData.workplaceAddress,
          groupType: customerData.groupType,
          groupMembers: customerData.groupMembers,
          selectedGroup: customerData.selectedGroup,
        }
        const cleanUserUpdateData = Object.fromEntries(
          Object.entries(userUpdateData).filter(([_, value]) => value !== undefined),
        )
        await updateUser(customerData.email, cleanUserUpdateData)
      }

      // Create booking with the correct structure
      const booking = await createBooking({
        userId: customerData.email!,
        package: customerData.selectedPackage!,
        assistant: assistant,
        region: customerData.selectedPackage?.id === "weekend-getaway" ? "Global" : customerData.selectedRegion,
        places: customerData.selectedPlaces,
        workplaceAddress: customerData.workplaceAddress,
        itinerary: customerData.itinerary,
        groupType: customerData.groupType,
        groupMembers: customerData.groupMembers,
        selectedGroup: customerData.selectedGroup,
      })

      // Track booking completion (conversion event)
      trackEvent("booking_completed", {
        booking_id: booking,
        user_email: customerData.email,
        user_name: customerData.name,
        package_id: customerData.selectedPackage?.id,
        package_name: customerData.selectedPackage?.name,
        package_price: customerData.selectedPackage?.price,
        assistant_name: assistant.name,
        region: customerData.selectedPackage?.id === "weekend-getaway" ? "Global" : customerData.selectedRegion,
        total_places: customerData.selectedPlaces?.length || 0,
        currency: "NGN",
        value: Number.parseFloat(customerData.selectedPackage?.price?.replace(/[₦,]/g, "") || "0"),
      })

      setTimeout(() => {
        addBotMessage(
          `You've selected ${assistant.name}. To finalize your booking & payment, click below to chat with our admin on WhatsApp.`,
        )

        setTimeout(() => {
          addBotMessage(
            `Thank you, ${customerData.name}! We're excited to host you. Click below to chat with our admin & complete your booking.`,
          )
          generateWhatsAppLink()
        }, 2000)
      }, 1500)
    } catch (error) {
      console.error("Error saving assistant selection:", error)
      addBotMessage("There was an error saving your selection. Please try again.")
    }
  }

  const generateWhatsAppLink = async () => {
    // Collect all package details for WhatsApp message
    const packageDetails = []

    // Basic booking info
    packageDetails.push(`📦 Package: ${customerData.selectedPackage?.name}`)
    packageDetails.push(`💰 Price: ${customerData.selectedPackage?.price}`)

    // Region and places info
    if (customerData.selectedPackage?.id === "weekend-getaway") {
      packageDetails.push(`📍 Region: Global (Weekend Getaway)`)
    } else if (customerData.selectedRegion) {
      const regionName = regions.find((r) => r.id === customerData.selectedRegion)?.name || customerData.selectedRegion
      packageDetails.push(`📍 Region: ${regionName}`)
    }

    if (customerData.selectedPlaces && customerData.selectedPlaces.length > 0) {
      packageDetails.push(`🏛️ Selected Places: ${customerData.selectedPlaces.join(", ")}`)
    }

    // Package-specific details
    if (customerData.itinerary) {
      packageDetails.push(`📋 Itinerary: ${customerData.itinerary}`)
    }

    if (customerData.workplaceAddress) {
      packageDetails.push(`🏢 Work Address: ${customerData.workplaceAddress}`)
    }

    if (customerData.groupType) {
      packageDetails.push(`👥 Group Type: ${customerData.groupType}`)
    }

    if (customerData.groupMembers) {
      packageDetails.push(`👤 Group Members: ${customerData.groupMembers}`)
    }

    if (customerData.selectedGroup) {
      packageDetails.push(
        `🎯 Selected Group: ${customerData.selectedGroup.name} (${customerData.selectedGroup.currentMembers}/${customerData.selectedGroup.maxMembers} members)`,
      )
    }

    // Assistant info
    if (customerData.selectedAssistant) {
      packageDetails.push(
        `🤝 Preferred Assistant: ${customerData.selectedAssistant.name} - ${customerData.selectedAssistant.specialty}`,
      )
    }

    const message = `🚀 *NEW PULORA BOOKING REQUEST*\n\n👤 *Customer Details:*\n• Name: ${customerData.name}\n• Email: ${customerData.email}\n• Phone: ${customerData.phone}\n\n${packageDetails.map((detail) => `• ${detail}`).join("\n")}\n\n📅 *Booking Timestamp:* ${new Date().toLocaleString(
      "en-NG",
      {
        timeZone: "Africa/Lagos",
        year: "numeric",
        month: "long",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      },
    )}\n\n🎯 *Next Steps:*\nPlease help complete payment and confirm this booking!\n\n---\n*This booking was created via Pulora's automated chatbot system*`

    const whatsappUrl = `https://wa.me/2347079132182?text=${encodeURIComponent(message)}`

    // Save the full curated booking info to Firestore
    const bookingRequestData = {
      user: {
        name: customerData.name,
        email: customerData.email,
        phone: customerData.phone,
      },
      package: customerData.selectedPackage,
      region: customerData.selectedPackage?.id === "weekend-getaway" ? "Global" : customerData.selectedRegion,
      places: customerData.selectedPlaces,
      itinerary: customerData.itinerary,
      workplaceAddress: customerData.workplaceAddress,
      groupType: customerData.groupType,
      groupMembers: customerData.groupMembers,
      selectedGroup: customerData.selectedGroup,
      assistant: customerData.selectedAssistant,
      whatsappMessage: message,
      whatsappUrl: whatsappUrl,
      timestamp: new Date().toISOString(),
    }

    await saveBookingRequestToFirestore(bookingRequestData)

    // Track WhatsApp link generation
    trackEvent("whatsapp_link_generated", {
      user_email: customerData.email,
      user_name: customerData.name,
      package_name: customerData.selectedPackage?.name,
      assistant_name: customerData.selectedAssistant?.name,
      whatsapp_url: whatsappUrl,
      total_details: packageDetails.length,
    })

    setTimeout(() => {
      // Add the WhatsApp message with HTML content
      setMessages((prev) => [
        ...prev,
        {
          id: generateMessageId(),
          text: `✅ Thank you, ${customerData.name}! We've locked in your trip details.`,
          html: `✅ Thank you, ${customerData.name}! We've locked in your trip details. <a href="${whatsappUrl}" target="_blank" rel="noopener noreferrer" style="color: #25D366; font-weight: 600; text-decoration: underline; cursor: pointer;">Click here to confirm via WhatsApp</a>.`,
          isUser: false,
          timestamp: new Date(),
        },
      ])

      setTimeout(() => {
        // Track WhatsApp link click when user actually clicks
        const handleWhatsAppClick = () => {
          trackEvent("whatsapp_link_clicked", {
            user_email: customerData.email,
            package_name: customerData.selectedPackage?.name,
            final_conversion: true,
          })
        }

        // Add event listener to track clicks on the WhatsApp link
        const whatsappLinks = document.querySelectorAll('a[href*="wa.me"]')
        whatsappLinks.forEach((link) => {
          link.addEventListener("click", handleWhatsAppClick)
        })
      }, 1000)
    }, 1000)
  }

  const getInputType = () => {
    switch (currentStep) {
      case "email":
        return "email"
      case "phone":
        return "tel"
      case "itinerary":
      case "workplace":
      case "group-members":
        return "textarea"
      default:
        return "text"
    }
  }

  const getPlaceholder = () => {
    switch (currentStep) {
      case "welcome":
        return "Your name..."
      case "email":
        return "your@email.com"
      case "phone":
        return "+234 xxx xxx xxxx"
      case "itinerary":
        return "Describe your planned itinerary..."
      case "workplace":
        return "Enter your home and work address..."
      case "place-selection":
        return "Press Send to continue with selected places..."
      default:
        return "Type your message..."
    }
  }

  const showInput =
    currentStep === "welcome" ||
    currentStep === "email" ||
    currentStep === "phone" ||
    currentStep === "itinerary" ||
    currentStep === "workplace" ||
    currentStep === "place-selection"

  return (
    <div className="min-h-screen bg-gradient-to-br from-secondary/20 to-background font-satoshi">
      <div className="container mx-auto max-w-4xl px-4 py-6">
        {/* Header with Logo */}
        <div className="text-center mb-6">
          <div className="flex items-center justify-center mb-4">
            <img src="/lovable-uploads/pulora.png" alt="Pulora Logo" className="w-10 h-30 sm:w-8 sm:h-13 mr-2" />
            <h1 className="text-2xl sm:text-3xl font-bold font-satoshi bg-gradient-to-r from-primary to-primary/70 bg-clip-text text-transparent">
              Pulora
            </h1>
          </div>
          <p className="text-sm sm:text-base text-muted-foreground">Explore the World, One Adventure at a Time.</p>
        </div>

        {/* Chat Interface */}
        <Card className="h-[70vh] min-h-[500px] max-h-[700px] flex flex-col bg-card/50 backdrop-blur-sm border-primary/20 shadow-lg">
          {/* Messages Area */}
          <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-3 sm:space-y-4">
            {messages.map((message) => (
              <div key={message.id} className={`flex ${message.isUser ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[90%] sm:max-w-[85%] p-3 sm:p-4 rounded-2xl ${
                    message.isUser
                      ? "bg-chat-bubble-user text-chat-bubble-user-foreground ml-2 sm:ml-4"
                      : "bg-chat-bubble-bot text-chat-bubble-bot-foreground mr-2 sm:mr-4"
                  }`}
                >
                  {/* Render HTML content if available, otherwise render text */}
                  {message.html ? (
                    <div
                      className="text-sm leading-relaxed break-words"
                      dangerouslySetInnerHTML={{ __html: message.html }}
                    />
                  ) : (
                    <p className="text-sm leading-relaxed break-words">{message.text}</p>
                  )}

                  {/* Package Options */}
                  {message.packages && (
                    <div className="mt-4 space-y-2">
                      {message.packages.map((pkg) => (
                        <div
                          key={pkg.id}
                          className="border border-primary/20 rounded-lg p-3 cursor-pointer hover:bg-primary/5 transition-colors touch-manipulation"
                          onClick={() => {
                            if (currentStep === "returning-user-choice") {
                              handleReturningUserChoice(pkg)
                            } else if (currentStep === "rebook-selection") {
                              handleRebookSelection(pkg)
                            } else if (currentStep === "modify-booking") {
                              // Directly handle modify options
                              if (pkg.id === "change-package") {
                                addUserMessage(pkg.name)
                                addBotMessage("Which package would you like to switch to?", {
                                  packages: packages,
                                })
                                setCurrentStep("package-selection")
                              } else if (pkg.id === "change-assistant") {
                                addUserMessage(pkg.name)
                                moveToAssistantSelection()
                              } else if (pkg.id === "change-region") {
                                addUserMessage(pkg.name)
                                addBotMessage("Which region are you interested in?", {
                                  regions,
                                })
                                setCurrentStep("region-selection")
                              }
                            } else {
                              handlePackageSelect(pkg)
                            }
                          }}
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                            <h4 className="font-semibold text-primary text-sm break-words">{pkg.name}</h4>
                            {pkg.price && (
                              <Badge variant="secondary" className="text-xs whitespace-nowrap self-start sm:self-center">
                                {pkg.price}
                              </Badge>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Region Options */}
                  {message.regions && (
                    <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {message.regions.map((region) => (
                        <Button
                          key={region.id}
                          variant="outline"
                          className="h-auto p-3 text-sm hover:bg-primary hover:text-primary-foreground transition-colors touch-manipulation bg-transparent"
                          onClick={() => handleRegionSelect(region)}
                        >
                          <MapPin className="h-4 w-4 mr-2 flex-shrink-0" />
                          <span className="break-words text-left">{region.name}</span>
                        </Button>
                      ))}
                    </div>
                  )}

                  {/* Place Options */}
                  {message.places && (
                    <div className="mt-4 space-y-2 max-h-64 overflow-y-auto">
                      <p className="text-xs text-muted-foreground mb-2">
                        Selected: {selectedPlaces.length} places
                        {selectedPlaces.length > 0 ? " - Press Send to continue" : " - Select places you want to visit"}
                      </p>
                      {message.places.map((place) => (
                        <Button
                          key={place.id}
                          variant={selectedPlaces.includes(place.id) ? "default" : "outline"}
                          className="w-full text-left justify-start h-auto p-3 transition-colors touch-manipulation"
                          onClick={() => handlePlaceSelect(place)}
                        >
                          <div className="flex items-center justify-between w-full gap-2">
                            <span className="text-sm break-words flex-1 min-w-0">{place.name}</span>
                            <Badge variant="secondary" className="text-xs whitespace-nowrap flex-shrink-0">
                              {place.type}
                            </Badge>
                          </div>
                        </Button>
                      ))}
                    </div>
                  )}

                  {/* Group Options */}
                  {message.groupOptions && (
                    <div className="mt-4 space-y-2">
                      {message.groupOptions.map((option) => (
                        <Button
                          key={option.id}
                          variant="outline"
                          className="w-full text-left justify-start h-auto p-3 hover:bg-primary hover:text-primary-foreground transition-colors touch-manipulation bg-transparent"
                          onClick={() => {
                            if (currentStep === "group-type") {
                              handleGroupTypeSelect(option)
                            } else if (currentStep === "group-creation-prompt") {
                              if (option.id === "join-group-1" || option.id === "join-group-2") {
                                // Handle join group options
                                console.log("🔘 Join group button clicked:", option.id)
                                console.log(
                                  "📊 Available weekend groups:",
                                  weekendGroups.map((g) => ({ id: g.id, groupNumber: g.groupNumber, name: g.name })),
                                )
                                console.log("📊 Weekend groups state length:", weekendGroups.length)

                                const groupNumber = option.id === "join-group-1" ? 1 : 2
                                const targetGroup = weekendGroups.find((g) => g.groupNumber === groupNumber)

                                console.log("🎯 Looking for group number:", groupNumber)
                                console.log("🎯 Found target group:", targetGroup)

                                if (targetGroup) {
                                  console.log("✅ Target group found, calling handleGroupSelect")
                                  handleGroupSelect(targetGroup as GroupOption)
                                } else {
                                  console.log("❌ Target group not found in weekendGroups state")
                                  addBotMessage("Sorry, this group is no longer available. Please try again.")
                                }
                              } else if (option.id === "create-group-1" || option.id === "create-group-2") {
                                // Handle create group options
                                handleGroupTypeSelect(option)
                              }
                            } else if (currentStep === "group-selection") {
                              if (option.id === "join-group-1" || option.id === "join-group-2") {
                                // Get the actual group data from the weekend groups
                                getWeekendGetawayGroups()
                                  .then((weekendGroups) => {
                                    const groupNumber = option.id === "join-group-1" ? 1 : 2
                                    const targetGroup = weekendGroups.find((g) => g.groupNumber === groupNumber)
                                    if (targetGroup) {
                                      handleGroupSelect(targetGroup as GroupOption)
                                    } else {
                                      addBotMessage("Sorry, this group is no longer available. Please try again.")
                                    }
                                  })
                                  .catch((error) => {
                                    console.error("Error fetching group details:", error)
                                    addBotMessage("Sorry, there was an error joining the group. Please try again.")
                                  })
                              } else {
                                handleGroupSelect(option as GroupOption)
                              }
                            }
                          }}
                        >
                          <div className="w-full">
                            <p className="font-medium text-sm break-words">{option.name}</p>
                            {(option as GroupOption).currentMembers && (
                              <p className="text-xs opacity-75 mt-1">
                                {(option as GroupOption).currentMembers}/{(option as GroupOption).maxMembers} members
                              </p>
                            )}
                          </div>
                        </Button>
                      ))}
                    </div>
                  )}

                  {/* Assistant Options */}
                  {message.assistants && (
                    <div className="mt-4 space-y-2">
                      {message.assistants.map((assistant) => (
                        <Button
                          key={assistant.id}
                          variant="outline"
                          className="w-full text-left justify-start h-auto p-3 hover:bg-primary hover:text-primary-foreground transition-colors touch-manipulation bg-transparent"
                          onClick={() => handleAssistantSelect(assistant)}
                        >
                          <div className="flex items-start w-full gap-3">
                            <User className="h-5 w-5 flex-shrink-0 text-primary" />
                            <div className="flex-1 min-w-0">
                              <p className="font-medium text-sm break-words">{assistant.name}</p>
                              <p className="text-xs opacity-75 break-words">{assistant.specialty}</p>
                              <p className="text-xs opacity-60 mt-1 break-words line-clamp-2">{assistant.bio}</p>
                            </div>
                          </div>
                        </Button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {isTyping && (
              <div className="flex justify-start">
                <div className="bg-chat-bubble-bot text-chat-bubble-bot-foreground p-3 rounded-2xl mr-4">
                  <div className="flex space-x-1">
                    <div className="w-2 h-2 bg-primary rounded-full animate-bounce"></div>
                    <div
                      className="w-2 h-2 bg-primary rounded-full animate-bounce"
                      style={{ animationDelay: "0.15s" }}
                    ></div>
                    <div
                      className="w-2 h-2 bg-primary rounded-full animate-bounce"
                      style={{ animationDelay: "0.3s" }}
                    ></div>
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Area */}
          <form onSubmit={handleInputSubmit} className="p-3 sm:p-4 border-t">
            <div className="flex gap-2">
              {showInput ? (
                <div className="flex-1">
                  {getInputType() === "textarea" ? (
                    <Textarea
                      placeholder={getPlaceholder()}
                      value={currentInput}
                      onChange={(e) => setCurrentInput(e.target.value)}
                      className="w-full min-h-[60px] text-sm"
                      maxLength={1000}
                    />
                  ) : (
                    <Input
                      type={getInputType()}
                      placeholder={getPlaceholder()}
                      value={currentInput}
                      onChange={(e) => setCurrentInput(e.target.value)}
                      className="w-full text-sm"
                      maxLength={getInputType() === "email" ? 254 : getInputType() === "tel" ? 20 : 100}
                    />
                  )}
                  {validationError && <p className="text-xs text-red-500 mt-1">{validationError}</p>}
                </div>
              ) : null}
              <Button type="submit" size="icon" className="h-10 w-10 sm:h-12 sm:w-12 touch-manipulation">
                <Send className="h-4 w-4" />
              </Button>
            </div>
          </form>
        </Card>

        {/* Footer */}
        <div className="text-center mt-6 sm:mt-8 pb-6 sm:pb-8">
          <Badge variant="secondary" className="text-xs">
            Powered by Pulo
          </Badge>
        </div>
      </div>
    </div>
  )
}

export default ChatBot
